<?php
// Customer and admin accounts.
// shortcut: no limit on wrong password attempts, add one before putting this on the public internet.
require __DIR__ . '/lib.php';

function sign_in(string $key, int $id): void
{
    session_regenerate_id(true);
    $_SESSION[$key] = $id;
}

function check_login(string $table, string $id_column): int
{
    $email = email_field();
    $pass = body()['password'] ?? '';
    $row = q("SELECT $id_column AS id, password FROM $table WHERE email = ?", [$email])->fetch();
    if (!$row || !is_string($pass) || !password_verify($pass, $row['password'])) {
        fail(401, 'That email and password do not match. Check both and try again.', 'password');
    }
    return $row['id'];
}

function has_admin(): bool
{
    return (bool) q('SELECT 1 FROM admins LIMIT 1')->fetchColumn();
}

$action = $_GET['action'] ?? 'me';

if ($action === 'me') {
    $c = current_customer();
    reply(200, [
        'customer' => $c ? [
            'fname' => $c['fname'], 'name' => $c['fname'] . ' ' . $c['lname'], 'email' => $c['email'], 'contact' => $c['contactnum'], 'points' => $c['loyalpoints'],
            'address' => q('SELECT address FROM customer_orders WHERE customer_id = ? ORDER BY corders_id DESC LIMIT 1', [$c['customer_id']])->fetchColumn() ?: '',
        ] : null,
        'admin' => current_admin(),
        'needsAdmin' => !has_admin(),
    ]);
}

if (!is_post()) {
    fail(405, 'Use POST for this.');
}

switch ($action) {
    case 'register':
        $f = text('fname', 'First name', 1, 50);
        $l = text('lname', 'Last name', 1, 50);
        $e = email_field();
        $p = phone_field();
        $hash = password_hash(password_field(), PASSWORD_BCRYPT);
        try {
            q('INSERT INTO customers (fname, lname, email, contactnum, password) VALUES (?, ?, ?, ?, ?)', [$f, $l, $e, $p, $hash]);
        } catch (PDOException $x) {
            if (($x->errorInfo[1] ?? 0) === 1062) {
                fail(409, 'That email already has an account. Log in instead.', 'email');
            }
            throw $x;
        }
        sign_in('customer_id', (int) db()->lastInsertId());
        break;

    case 'login':
        sign_in('customer_id', check_login('customers', 'customer_id'));
        break;

    case 'logout':
        unset($_SESSION['customer_id']);
        break;

    case 'admin_login':
        sign_in('admin_id', check_login('admins', 'admin_id'));
        break;

    case 'admin_logout':
        unset($_SESSION['admin_id']);
        break;

    case 'admin_setup': // only works while there is no admin at all
        if (has_admin()) {
            fail(403, 'An admin account already exists. Log in instead.');
        }
        $n = text('name', 'Full name', 2, 100);
        $e = email_field();
        q('INSERT INTO admins (full_name, email, password) VALUES (?, ?, ?)', [$n, $e, password_hash(password_field(), PASSWORD_BCRYPT)]);
        sign_in('admin_id', (int) db()->lastInsertId());
        break;

    default:
        fail(404, 'Unknown action.');
}
reply(200, ['ok' => true]);

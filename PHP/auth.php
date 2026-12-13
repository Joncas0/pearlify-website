<?php
// Customer and admin accounts.
require __DIR__ . '/lib.php';

/** A password as typed. It is never trimmed, since spaces can be part of it. */
function typed(string $key): string
{
    $v = body()[$key] ?? '';
    return is_string($v) ? $v : '';
}

/** Checks an email and password and logs that person in. Five wrong tries lock that email for this visitor for 15 minutes. */
function log_in(string $table, string $column): void
{
    $email = email_field();
    // shortcut: counted per email and address, so many addresses together can still guess. Add a captcha before a public launch.
    $key = hash('sha256', "$table|$email|{$_SERVER['REMOTE_ADDR']}");
    q('DELETE FROM login_attempts WHERE tried_at < ?', [date('Y-m-d H:i:s', strtotime('-15 minutes'))]);
    q('INSERT INTO login_attempts (login_key, tried_at) VALUES (?, ?)', [$key, date('Y-m-d H:i:s')]); // before the check, so parallel tries count too
    if (q('SELECT COUNT(*) FROM login_attempts WHERE login_key = ?', [$key])->fetchColumn() > 5) {
        fail(429, 'Too many wrong passwords. Wait 15 minutes, then try again.', 'password');
    }
    $row = q("SELECT $column AS id, password FROM $table WHERE email = ?", [$email])->fetch();
    if (!$row) {
        password_hash('x', PASSWORD_BCRYPT); // takes as long as a real check, so the reply time does not reveal which emails exist
    }
    if (!$row || !password_verify(typed('password'), $row['password'])) {
        fail(401, 'That email and password do not match. Check both and try again.', 'password');
    }
    q('DELETE FROM login_attempts WHERE login_key = ?', [$key]);
    sign_in($column, $row['id'], $row['password']);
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
            'fname' => $c['fname'], 'lname' => $c['lname'], 'name' => $c['fname'] . ' ' . $c['lname'], 'email' => $c['email'], 'contact' => $c['contactnum'], 'points' => $c['loyalpoints'], 'freeDrinkPoints' => FREE_DRINK_COST,
            'address' => q('SELECT address FROM customer_orders WHERE customer_id = ? ORDER BY corders_id DESC LIMIT 1', [$c['customer_id']])->fetchColumn() ?: '',
        ] : null,
        'admin' => current_admin() !== null,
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
        sign_in('customer_id', (int) db()->lastInsertId(), $hash);
        break;

    case 'login':
        log_in('customers', 'customer_id');
        break;

    case 'logout':
        unset($_SESSION['customer_id']);
        break;

    case 'details': // the email stays, since it is the login
        $c = current_customer() ?? fail(401, 'Log in again to change your details.');
        q('UPDATE customers SET fname = ?, lname = ?, contactnum = ? WHERE customer_id = ?',
            [text('fname', 'First name', 1, 50), text('lname', 'Last name', 1, 50), phone_field(), $c['customer_id']]);
        break;

    case 'password':
        $admin = ($_GET['as'] ?? '') === 'admin';
        [$table, $column] = $admin ? ['admins', 'admin_id'] : ['customers', 'customer_id'];
        $me = ($admin ? current_admin() : current_customer()) ?? fail(401, 'Log in again to change your password.');
        if (!password_verify(typed('current'), $me['password'])) {
            fail(422, 'That is not your current password.', 'current');
        }
        $hash = password_hash(password_field(), PASSWORD_BCRYPT);
        q("UPDATE $table SET password = ? WHERE $column = ?", [$hash, $me[$column]]);
        sign_in($column, $me[$column], $hash); // keeps this device logged in
        break;

    case 'admin_login':
        log_in('admins', 'admin_id');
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
        $hash = password_hash(password_field(), PASSWORD_BCRYPT);
        q('INSERT INTO admins (full_name, email, password) VALUES (?, ?, ?)', [$n, $e, $hash]);
        sign_in('admin_id', (int) db()->lastInsertId(), $hash);
        break;

    default:
        fail(404, 'Unknown action.');
}
reply(200, ['ok' => true]);

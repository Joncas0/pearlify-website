<?php
// Customer and admin accounts.
require __DIR__ . '/lib.php';

/** The table and key column this request is about. Only these two pairs ever reach a query. */
function account(): array
{
    return ($_GET['as'] ?? '') === 'admin' ? ['admins', 'admin_id'] : ['customers', 'customer_id'];
}

/** Checks an email and password and logs that person in. */
function log_in(string $table, string $column): void
{
    check_captcha();
    $email = email_field();
    if (too_many_tries("$table|$email")) {
        fail(429, 'Too many wrong passwords. Wait 15 minutes, then try again.', 'password');
    }
    $row = q("SELECT $column AS id, password FROM $table WHERE email = ?", [$email])->fetch();
    if (!$row) {
        password_hash('x', PASSWORD_BCRYPT); // takes as long as a real check, so the reply time does not reveal which emails exist
    }
    if (!$row || !password_verify(typed('password'), $row['password'])) {
        fail(401, 'That email and password do not match. Check both and try again.', 'password');
    }
    forget_tries("$table|$email");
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
        'canReset' => (bool) config()['mail'],
        'captcha' => config()['captcha']['site_key'] ?? null,
    ]);
}

if (!is_post()) {
    fail(405, 'Use POST for this.');
}

switch ($action) {
    case 'register':
        check_captcha();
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
        [$table, $column] = account();
        $me = signed_in($table, $column) ?? fail(401, 'Log in again to change your password.');
        if (too_many_tries("password|$table|{$me['email']}")) {
            fail(429, 'Too many wrong passwords. Wait 15 minutes, then try again.', 'current');
        }
        if (!password_verify(typed('current'), $me['password'])) {
            fail(422, 'That is not your current password.', 'current');
        }
        $hash = password_hash(password_field(), PASSWORD_BCRYPT);
        q("UPDATE $table SET password = ? WHERE $column = ?", [$hash, $me[$column]]);
        q("DELETE FROM password_resets WHERE $column = ?", [$me[$column]]);
        forget_tries("password|$table|{$me['email']}");
        sign_in($column, $me[$column], $hash); // keeps this device logged in
        break;

    case 'forgot':
        config()['mail'] ?? fail(503, 'Password reset by email is not set up yet. Contact the shop for help.');
        check_captcha();
        $email = email_field();
        [$table, $column] = account();
        if (too_many_tries("forgot|$table|$email")) {
            fail(429, 'Too many requests. Wait 15 minutes, then try again.');
        }
        $me = q("SELECT $column AS id FROM $table WHERE email = ?", [$email])->fetch();
        reply_early(['ok' => true]); // the same answer, just as fast, whether or not the account exists
        if ($me) {
            $token = bin2hex(random_bytes(32));
            q("DELETE FROM password_resets WHERE $column = ?", [$me['id']]); // only the newest link works
            q("INSERT INTO password_resets ($column, token_hash, expires_at) VALUES (?, ?, ?)", [$me['id'], hash('sha256', $token), date('Y-m-d H:i:s', strtotime('+30 minutes'))]);
            // After the # the token stays in the browser and out of server logs
            $link = rtrim(config()['site_url'], '/') . "/HTML/reset-password.html#$token";
            send_mail($email, 'Reset your Pearlify password', "Someone asked to reset the password of your Pearlify account.\n\nIf it was you, open this link within 30 minutes and choose a new password:\n$link\n\nIf it was not you, ignore this email. Your password has not changed.\n\nPearlify");
        }
        exit;

    case 'reset':
        $hash = password_hash(password_field(), PASSWORD_BCRYPT); // checked first, so a weak password does not use up the link
        db()->beginTransaction();
        $r = q('SELECT customer_id, admin_id FROM password_resets WHERE token_hash = ? AND expires_at > ? FOR UPDATE', [hash('sha256', typed('token')), date('Y-m-d H:i:s')])->fetch()
            ?: fail(410, 'This link has expired or was already used. Ask for a new one.');
        [$table, $column] = $r['admin_id'] ? ['admins', 'admin_id'] : ['customers', 'customer_id'];
        q("UPDATE $table SET password = ? WHERE $column = ?", [$hash, $r[$column]]); // a changed password also logs out every device
        q("DELETE FROM password_resets WHERE $column = ?", [$r[$column]]);
        forget_tries("$table|" . q("SELECT email FROM $table WHERE $column = ?", [$r[$column]])->fetchColumn());
        db()->commit();
        reply(200, ['ok' => true, 'admin' => $column === 'admin_id']);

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

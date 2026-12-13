<?php
// Shared by every API file: database, session, input checks and JSON replies.
declare(strict_types=1);

const SIZE_UPCHARGE   = ['Regular' => 0, 'Large' => 25];
const SWEETNESS       = ['0%', '30%', '50%', '70%', '100%'];
const MAX_ADDONS      = 2;
const MAX_PER_ITEM    = 10;
const MAX_PER_ORDER   = 20;
const PESOS_PER_POINT = 100;
const FREE_DRINK_COST = 10;
const CATEGORIES      = ['classic', 'premium', 'oreo', 'fruity'];
const CANCEL_REASONS  = ['invalid_info', 'out_of_stock', 'delivery_area', 'payment_issue', 'prank_order'];

ini_set('display_errors', '0');
ini_set('zend.exception_ignore_args', '1'); // error logs must never hold a piece of a password
date_default_timezone_set('Asia/Manila');
header_remove('X-Powered-By');
ini_set('session.use_strict_mode', '1'); // ignore session ids this server did not make
session_set_cookie_params(['httponly' => true, 'samesite' => 'Lax', 'secure' => !empty($_SERVER['HTTPS'])]);
session_name('pearlify');
session_start();

set_exception_handler(function (Throwable $e): void {
    error_log((string) $e);
    $offline = $e instanceof PDOException && in_array($e->getCode(), [1044, 1045, 1049, 2002, 2006, '42S02'], true);
    reply($offline ? 503 : 500, ['error' => $offline
        ? 'The shop database is not ready. Check that MySQL is running, pearlify.sql is imported and PHP/config.php is correct.'
        : 'Something went wrong on our side. Please try again.']);
});

function reply(int $status, array $data): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

/** Answers now and lets the script keep working, so slow work like sending email can not be noticed from the reply time. */
function reply_early(array $data): void
{
    ignore_user_abort(true);
    session_write_close();
    $json = json_encode($data, JSON_THROW_ON_ERROR);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('Connection: close');
    header('Content-Length: ' . strlen($json));
    echo $json;
    while (ob_get_level() > 0) {
        ob_end_flush();
    }
    flush();
}

/** Stops with an error message. $field names the form field to highlight. */
function fail(int $status, string $message, ?string $field = null): never
{
    reply($status, ['error' => $message, 'field' => $field]);
}

function config(): array
{
    static $config = null;
    if ($config === null) {
        $file = getenv('PEARLIFY_CONFIG') ?: __DIR__ . '/config.php'; // tests point this at their own database
        if (!is_file($file)) {
            fail(503, 'PHP/config.php is missing. Copy PHP/config.sample.php and fill in your MySQL login.');
        }
        $config = (require $file) + ['site_url' => '', 'mail' => null, 'captcha' => null];
    }
    return $config;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = config();
        $pdo = new PDO("mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4", $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        // XAMPP's MariaDB is not strict by default and would quietly shorten or change bad values. Refuse them instead.
        $pdo->exec("SET time_zone = '+08:00', sql_mode = 'STRICT_ALL_TABLES,ONLY_FULL_GROUP_BY,NO_ZERO_DATE,NO_ZERO_IN_DATE,ERROR_FOR_DIVISION_BY_ZERO,NO_ENGINE_SUBSTITUTION'");
    }
    return $pdo;
}

function q(string $sql, array $args = []): PDOStatement
{
    $s = db()->prepare($sql);
    $s->execute($args);
    return $s;
}

/** True for POST. Other sites cannot send this header, so it also blocks forged requests. */
function is_post(): bool
{
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        return false;
    }
    if (($_SERVER['HTTP_X_REQUESTED_WITH'] ?? '') !== 'pearlify') {
        fail(403, 'Request blocked.');
    }
    return true;
}

function body(): array
{
    static $data = null;
    if ($data === null) {
        $data = $_POST ?: json_decode(file_get_contents('php://input') ?: '', true);
        $data = is_array($data) ? $data : [];
    }
    return $data;
}

/** A trimmed text field with length limits. */
function text(string $key, string $label, int $min, int $max): string
{
    $v = body()[$key] ?? '';
    $v = is_string($v) ? trim($v) : '';
    $n = mb_strlen($v);
    if ($n === 0 && $min > 0) {
        fail(422, "$label is required.", $key);
    }
    if ($n < $min) {
        fail(422, "$label needs at least $min characters.", $key);
    }
    if ($n > $max) {
        fail(422, "$label can be at most $max characters.", $key);
    }
    return $v;
}

/** A password or token as typed. It is never trimmed, since spaces can be part of a password. */
function typed(string $key): string
{
    $v = body()[$key] ?? '';
    return is_string($v) ? $v : '';
}

function email_field(): string
{
    $v = strtolower(text('email', 'Email', 1, 100));
    if (!filter_var($v, FILTER_VALIDATE_EMAIL)) {
        fail(422, 'Enter a valid email, like juan@example.com.', 'email');
    }
    return $v;
}

function phone_field(): string
{
    $v = preg_replace('/[\s-]/', '', text('contact', 'Mobile number', 1, 20));
    if (!preg_match('/^09\d{9}$/', $v)) {
        fail(422, 'Enter an 11-digit mobile number that starts with 09.', 'contact');
    }
    return $v;
}

function password_field(): string
{
    $v = body()['password'] ?? '';
    if (!is_string($v) || mb_strlen($v) < 8) {
        fail(422, 'Use at least 8 characters for the password.', 'password');
    }
    if (strlen($v) > 72) { // bcrypt ignores anything longer
        fail(422, 'Use at most 72 characters for the password.', 'password');
    }
    return $v;
}

/** Logs a customer or admin in. $column is 'customer_id' or 'admin_id', both in the session and in the table. */
function sign_in(string $column, int $id, string $password_hash): void
{
    session_regenerate_id(true);
    $_SESSION[$column] = $id;
    $_SESSION["{$column}_pw"] = hash('sha256', $password_hash);
}

/** The logged-in row, or null. A changed password no longer matches, which logs out every other device. */
function signed_in(string $table, string $column): ?array
{
    $id = $_SESSION[$column] ?? null;
    $me = $id ? q("SELECT * FROM $table WHERE $column = ?", [$id])->fetch() : false;
    return $me && hash_equals($_SESSION["{$column}_pw"] ?? '', hash('sha256', $me['password'])) ? $me : null;
}

function try_key(string $what): string
{
    return hash('sha256', "$what|{$_SERVER['REMOTE_ADDR']}");
}

/** Counts this try and says whether there were more than five in 15 minutes, per account and visitor. */
function too_many_tries(string $what): bool
{
    // shortcut: counted per account and address, so many addresses together can still guess. Turn on the captcha before a public launch.
    q('DELETE FROM login_attempts WHERE tried_at < ?', [date('Y-m-d H:i:s', strtotime('-15 minutes'))]);
    q('INSERT INTO login_attempts (login_key, tried_at) VALUES (?, ?)', [try_key($what), date('Y-m-d H:i:s')]); // counted first, so parallel tries count too
    return q('SELECT COUNT(*) FROM login_attempts WHERE login_key = ?', [try_key($what)])->fetchColumn() > 5;
}

function forget_tries(string $what): void
{
    q('DELETE FROM login_attempts WHERE login_key = ?', [try_key($what)]);
}

/** Asks Cloudflare whether the visitor passed the captcha. Does nothing until PHP/config.php has the keys. */
function check_captcha(): void
{
    if (!config()['captcha']) {
        return;
    }
    $ask = curl_init('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    curl_setopt_array($ask, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_POSTFIELDS => http_build_query([
        'secret' => config()['captcha']['secret'], 'response' => typed('cf-turnstile-response'), 'remoteip' => $_SERVER['REMOTE_ADDR'],
    ])]);
    $answer = json_decode((string) curl_exec($ask), true);
    if ($answer === null) {
        error_log('Captcha check failed: ' . curl_error($ask));
        fail(503, 'The robot check is not responding. Try again in a moment.');
    }
    if (empty($answer['success'])) {
        fail(400, 'Finish the "not a robot" check, then try again.');
    }
}

function send_mail(string $to, string $subject, string $text): void
{
    foreach (['Exception', 'PHPMailer', 'SMTP'] as $file) {
        require_once __DIR__ . "/vendor/PHPMailer/$file.php";
    }
    $m = config()['mail'];
    $mail = new PHPMailer\PHPMailer\PHPMailer(true);
    $mail->isSMTP();
    $mail->Host = $m['host'];
    $mail->Port = $m['port'];
    $mail->SMTPSecure = [465 => 'ssl', 587 => 'tls'][$m['port']] ?? '';
    $mail->SMTPAuth = !empty($m['user']);
    $mail->Username = $m['user'] ?? '';
    $mail->Password = $m['pass'] ?? '';
    $mail->Timeout = 15;
    $mail->CharSet = 'UTF-8';
    $mail->setFrom($m['from'], 'Pearlify');
    $mail->addAddress($to);
    $mail->Subject = $subject;
    $mail->Body = $text;
    $mail->send();
}

function current_customer(): ?array
{
    return signed_in('customers', 'customer_id');
}

function current_admin(): ?array
{
    return signed_in('admins', 'admin_id');
}

function require_admin(): array
{
    return current_admin() ?? fail(401, 'Log in as an admin to continue.');
}

function iso(?string $t): ?string
{
    return $t === null ? null : date('c', strtotime($t));
}

/** Orders with their items, in the shape the pages use. */
function load_orders(string $where, array $args): array
{
    $orders = [];
    $sql = "SELECT o.*, r.rating, r.comment FROM customer_orders o LEFT JOIN reviews r ON r.corder_id = o.corders_id
            WHERE $where ORDER BY o.order_placed DESC, o.corders_id DESC";
    foreach (q($sql, $args) as $o) {
        $orders[$o['corders_id']] = [
            'id' => $o['order_code'],
            'customer' => ['name' => $o['full_name'], 'phone' => $o['contactnum'], 'email' => $o['email'], 'address' => $o['address']],
            'notes' => $o['notes'],
            'payment' => $o['paymethod'],
            'status' => $o['status'],
            'discount' => $o['discount'],
            'total' => $o['total'],
            'points' => $o['loyalpts_earn'],
            'timestamps' => [
                'order_received' => iso($o['order_placed']), 'preparing' => iso($o['preparing_at']), 'out_for_delivery' => iso($o['out_at']),
                'delivered' => iso($o['delivered_at']), 'cancelled' => iso($o['cancelled_at']),
            ],
            'cancelReason' => $o['cancel_reason'],
            'cancelNotes' => $o['cancel_notes'],
            'review' => $o['rating'] === null ? null : ['rating' => $o['rating'], 'comment' => $o['comment']],
            'items' => [],
        ];
    }
    if ($orders) {
        $in = implode(',', array_fill(0, count($orders), '?'));
        $sql = "SELECT i.*, m.category, m.image, a.ao_name AS a1, b.ao_name AS a2 FROM item_orders i
                JOIN menu m ON m.menu_id = i.menu_id LEFT JOIN addons a ON a.addons_id = i.addons1 LEFT JOIN addons b ON b.addons_id = i.addons2
                WHERE i.corder_id IN ($in) ORDER BY i.itemorder_id";
        foreach (q($sql, array_keys($orders)) as $i) {
            $orders[$i['corder_id']]['items'][] = [
                'name' => $i['item_name'], 'category' => $i['category'], 'image' => $i['image'], 'size' => $i['size'], 'sugar' => $i['sweetlvl'],
                'addons' => array_values(array_filter([$i['a1'], $i['a2']])), 'quantity' => $i['quantity'], 'price' => $i['unit_price'],
            ];
        }
    }
    return array_values($orders);
}

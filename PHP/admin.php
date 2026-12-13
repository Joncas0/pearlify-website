<?php
// Everything the admin pages need. Every action requires an admin login.
require __DIR__ . '/lib.php';

const NEXT_STATUS = [ // current status => [next status, column that records when]
    'order_received' => ['preparing', 'preparing_at'],
    'preparing' => ['out_for_delivery', 'out_at'],
    'out_for_delivery' => ['delivered', 'delivered_at'],
];

$me = require_admin();
$action = (is_post() ? 'POST ' : 'GET ') . ($_GET['action'] ?? '');
$now = date('Y-m-d H:i:s');

/** Locks one order for a change. A failed request closes the connection, which undoes the transaction. */
function lock_order(): array
{
    db()->beginTransaction();
    $code = body()['id'] ?? '';
    $o = is_string($code) ? q('SELECT * FROM customer_orders WHERE order_code = ? FOR UPDATE', [$code])->fetch() : false;
    return $o ?: fail(404, 'That order no longer exists.');
}

/** Stores an uploaded photo and returns its path, or null when none was sent. */
function save_image(): ?string
{
    $f = $_FILES['image'] ?? null;
    if (!$f || $f['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if ($f['error'] !== UPLOAD_ERR_OK || $f['size'] > 2 * 1024 * 1024) {
        fail(422, 'The photo is too large. Use one under 2 MB.', 'image');
    }
    // The extension comes from the real file type, so a script can never be saved as one.
    $type = getimagesize($f['tmp_name'])['mime'] ?? '';
    $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$type] ?? fail(422, 'Use a PNG, JPG or WebP photo.', 'image');
    $dir = dirname(__DIR__) . '/media/uploads';
    is_dir($dir) || mkdir($dir, 0775, true);
    $file = bin2hex(random_bytes(8)) . ".$ext";
    if (!move_uploaded_file($f['tmp_name'], "$dir/$file")) {
        fail(500, 'The photo could not be saved. Check that media/uploads is writable.', 'image');
    }
    return "media/uploads/$file";
}

switch ($action) {
    case 'GET orders':
        $from = match ($_GET['period'] ?? 'today') {
            'week' => date('Y-m-d', strtotime('-6 days')),
            'month' => date('Y-m-d', strtotime('-29 days')),
            'all' => '2000-01-01',
            default => date('Y-m-d'),
        };
        // The orders page also asks for unfinished orders from earlier days, so none is forgotten at midnight.
        $open = isset($_GET['open']) ? " OR o.status NOT IN ('delivered', 'cancelled')" : '';
        // shortcut: "all" returns every order in one reply, add paging past a few thousand orders.
        reply(200, [
            'orders' => load_orders("(o.order_placed >= ?$open)", [$from]),
            'waiting' => q("SELECT COUNT(*) FROM customer_orders WHERE status = 'order_received'")->fetchColumn(),
        ]);

    case 'POST advance':
        $o = lock_order();
        // "from" is what the admin saw. If someone else moved the order first, do not skip a stage.
        if (!isset(NEXT_STATUS[$o['status']]) || $o['status'] !== (body()['from'] ?? null)) {
            fail(409, 'Someone else already changed this order. The list is refreshed now.');
        }
        [$next, $column] = NEXT_STATUS[$o['status']];
        q("UPDATE customer_orders SET status = ?, $column = ? WHERE corders_id = ?", [$next, $now, $o['corders_id']]);
        if ($next === 'delivered' && $o['customer_id']) {
            $points = intdiv($o['total'], PESOS_PER_POINT);
            q('UPDATE customer_orders SET loyalpts_earn = ? WHERE corders_id = ?', [$points, $o['corders_id']]);
            q('UPDATE customers SET loyalpoints = loyalpoints + ? WHERE customer_id = ?', [$points, $o['customer_id']]);
        }
        db()->commit();
        reply(200, ['status' => $next]);

    case 'POST cancel':
        $reason = body()['reason'] ?? '';
        if (!in_array($reason, CANCEL_REASONS, true)) {
            fail(422, 'Choose a reason for cancelling.', 'reason');
        }
        $notes = text('notes', 'Notes', 0, 300);
        $o = lock_order();
        if (!isset(NEXT_STATUS[$o['status']])) {
            fail(409, 'This order is already finished, so it cannot be cancelled.');
        }
        q("UPDATE customer_orders SET status = 'cancelled', cancelled_at = ?, cancel_reason = ?, cancel_notes = ? WHERE corders_id = ?", [$now, $reason, $notes, $o['corders_id']]);
        if ($o['customer_id'] && $o['loyalpts_used']) { // give spent points back
            q('UPDATE customers SET loyalpoints = loyalpoints + ? WHERE customer_id = ?', [$o['loyalpts_used'], $o['customer_id']]);
        }
        db()->commit();
        reply(200, ['ok' => true]);

    case 'GET drinks':
        reply(200, ['drinks' => q('SELECT menu_id AS id, menu_name AS name, category, base_price AS price, image, is_available AS available FROM menu ORDER BY category, menu_name')->fetchAll()]);

    case 'POST drink': // no id adds a drink, an id edits it
        $id = (int) (body()['id'] ?? 0);
        $name = text('name', 'Drink name', 2, 60);
        $category = body()['category'] ?? '';
        if (!in_array($category, CATEGORIES, true)) {
            fail(422, 'Choose a series.', 'category');
        }
        $price = filter_var(body()['price'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 9999]]);
        if ($price === false) {
            fail(422, 'Enter a whole price from 1 to 9999 pesos.', 'price');
        }
        $available = (body()['available'] ?? '') === '1' ? 1 : 0;
        $old = $id ? (q('SELECT image FROM menu WHERE menu_id = ?', [$id])->fetchColumn() ?: fail(404, 'That drink no longer exists.')) : null;
        $image = save_image() ?? $old ?? fail(422, 'Add a photo of the drink.', 'image');
        if ($id) {
            q('UPDATE menu SET menu_name = ?, category = ?, base_price = ?, is_available = ?, image = ? WHERE menu_id = ?', [$name, $category, $price, $available, $image, $id]);
        } else {
            $slug = substr(trim(preg_replace('/[^a-z0-9]+/', '-', strtolower($name)), '-'), 0, 50) . '-' . bin2hex(random_bytes(3));
            q('INSERT INTO menu (slug, menu_name, category, base_price, is_available, image) VALUES (?, ?, ?, ?, ?, ?)', [$slug, $name, $category, $price, $available, $image]);
        }
        reply(200, ['ok' => true]);

    case 'GET reviews':
        $rows = q('SELECT r.rating, r.comment, r.created_at, o.order_code, o.full_name FROM reviews r JOIN customer_orders o ON o.corders_id = r.corder_id ORDER BY r.review_id DESC')->fetchAll();
        reply(200, ['reviews' => array_map(fn ($r) => ['rating' => $r['rating'], 'comment' => $r['comment'], 'date' => iso($r['created_at']),
            'order' => $r['order_code'], 'name' => $r['full_name']], $rows)]);

    case 'GET users':
        $rows = q("SELECT c.fname, c.lname, c.email, c.contactnum, c.loyalpoints, c.created_at,
                     COUNT(o.corders_id) AS orders, COALESCE(SUM(CASE WHEN o.status = 'delivered' THEN o.total END), 0) AS spent
                   FROM customers c LEFT JOIN customer_orders o ON o.customer_id = c.customer_id GROUP BY c.customer_id, c.fname, c.lname, c.email, c.contactnum, c.loyalpoints, c.created_at ORDER BY c.customer_id DESC")->fetchAll();
        reply(200, ['users' => array_map(fn ($r) => ['name' => $r['fname'] . ' ' . $r['lname'], 'email' => $r['email'], 'contact' => $r['contactnum'],
            'points' => $r['loyalpoints'], 'orders' => $r['orders'], 'spent' => (int) $r['spent'], 'joined' => iso($r['created_at'])], $rows)]);

    case 'GET admins':
        $rows = q('SELECT admin_id, full_name, email, created_at FROM admins ORDER BY admin_id')->fetchAll();
        reply(200, ['admins' => array_map(fn ($r) => ['id' => $r['admin_id'], 'name' => $r['full_name'], 'email' => $r['email'],
            'added' => iso($r['created_at']), 'me' => $r['admin_id'] === $me['admin_id']], $rows)]);

    case 'POST admin_add':
        $name = text('name', 'Full name', 2, 100);
        $email = email_field();
        $hash = password_hash(password_field(), PASSWORD_BCRYPT);
        $done = q('INSERT IGNORE INTO admins (full_name, email, password) VALUES (?, ?, ?)', [$name, $email, $hash]);
        $done->rowCount() ? reply(201, ['ok' => true]) : fail(409, 'That email is already an admin.', 'email');

    case 'POST admin_remove':
        $id = (int) (body()['id'] ?? 0);
        if ($id === $me['admin_id']) {
            fail(409, 'You cannot remove your own account.');
        }
        db()->beginTransaction(); // two admins removing each other at once must not leave the shop with none
        if (!in_array($me['admin_id'], q('SELECT admin_id FROM admins FOR UPDATE')->fetchAll(PDO::FETCH_COLUMN), true)) {
            fail(401, 'Log in as an admin to continue.');
        }
        q('DELETE FROM admins WHERE admin_id = ?', [$id]);
        db()->commit();
        reply(200, ['ok' => true]);

    default:
        fail(404, 'Unknown action.');
}

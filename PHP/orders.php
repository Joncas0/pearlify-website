<?php
// POST: place an order. GET ?code=: one order. GET ?mine=1: the logged-in customer's orders.
require __DIR__ . '/lib.php';

if (!is_post()) {
    if (isset($_GET['mine'])) {
        $c = current_customer() ?? fail(401, 'Log in to see your orders.');
        reply(200, ['orders' => load_orders('o.customer_id = ?', [$c['customer_id']])]);
    }
    $code = $_GET['code'] ?? '';
    $found = is_string($code) ? load_orders('o.order_code = ?', [$code]) : [];
    unset($found[0]['cancelNotes']); // written for staff only
    $found ? reply(200, ['order' => $found[0]]) : fail(404, 'We could not find that order. Check the order number.');
}

// The same key means the same checkout: a double press, a refresh, or a retry after the connection dropped
$key = body()['key'] ?? null;
if ($key !== null && (!is_string($key) || !preg_match('/^[a-f0-9]{32}$/', $key))) {
    fail(422, 'Reload the page and try again.');
}
$placed = fn () => $key === null ? false : q('SELECT order_code FROM customer_orders WHERE request_key = ?', [$key])->fetchColumn();
if ($first = $placed()) {
    reply(200, ['id' => $first]);
}

// Delivery details
$name = text('name', 'Full name', 2, 100);
$email = email_field();
$contact = phone_field();
$address = text('address', 'Delivery address', 10, 255);
$notes = text('notes', 'Notes', 0, 300);
$pay = body()['payment'] ?? '';
if (!in_array($pay, ['cod', 'gcash'], true)) {
    fail(422, 'Choose a payment method.', 'payment');
}

// Items: prices always come from the database, never from the browser
$items = body()['items'] ?? [];
if (!is_array($items) || !$items) {
    fail(422, 'Your cart is empty.');
}
$menu = q('SELECT slug, menu_id, menu_name, base_price, is_available FROM menu')->fetchAll(PDO::FETCH_UNIQUE);
$addons = q('SELECT ao_name, addons_id, price FROM addons')->fetchAll(PDO::FETCH_UNIQUE);
$rows = [];
$subtotal = $count = 0;
$cheapest = PHP_INT_MAX;
foreach ($items as $i) {
    $i = is_array($i) ? $i : [];
    $id = $i['id'] ?? null;
    $drink = is_string($id) ? ($menu[$id] ?? null) : null;
    if (!$drink || !$drink['is_available']) {
        fail(409, ($drink['menu_name'] ?? 'One of your drinks') . ' is no longer available. Remove it from your cart to continue.');
    }
    $size = $i['size'] ?? null;
    $sugar = $i['sugar'] ?? null;
    $extra = is_array($i['addons'] ?? null) ? array_values(array_filter($i['addons'], 'is_string')) : [];
    if (!is_string($size) || !isset(SIZE_UPCHARGE[$size]) || !in_array($sugar, SWEETNESS, true)
        || count($extra) > MAX_ADDONS || count(array_unique($extra)) !== count($extra) || array_diff($extra, array_keys($addons))) {
        fail(422, "The options for {$drink['menu_name']} are not valid. Remove it and add it again.");
    }
    $qty = $i['qty'] ?? 0;
    if (!is_int($qty) || $qty < 1 || $qty > MAX_PER_ITEM) {
        fail(422, 'You can order 1 to ' . MAX_PER_ITEM . " of {$drink['menu_name']}.");
    }
    $unit = $drink['base_price'] + SIZE_UPCHARGE[$size];
    foreach ($extra as $a) {
        $unit += $addons[$a]['price'];
    }
    $count += $qty;
    $subtotal += $unit * $qty;
    $cheapest = min($cheapest, $drink['base_price']);
    $rows[] = [$drink['menu_id'], $drink['menu_name'], $size, $sugar, $addons[$extra[0] ?? '']['addons_id'] ?? null, $addons[$extra[1] ?? '']['addons_id'] ?? null, $qty, $unit];
}
if ($count > MAX_PER_ORDER) {
    fail(422, 'One order can have at most ' . MAX_PER_ORDER . ' drinks. Remove some to continue.');
}

$customer = current_customer();
$redeem = !empty(body()['usePoints']);
if ($redeem && !$customer) {
    fail(401, 'Log in again to use your points.');
}
$discount = $redeem ? $cheapest : 0; // a free drink covers the base price of the cheapest one
$total = $subtotal - $discount;
if ((body()['total'] ?? null) !== $total) {
    fail(409, 'A price changed while you were ordering. Review the new total, then place the order again.', 'total');
}

$pdo = db();
$pdo->beginTransaction();
if ($redeem) {
    $spent = q('UPDATE customers SET loyalpoints = loyalpoints - ? WHERE customer_id = ? AND loyalpoints >= ?', [FREE_DRINK_COST, $customer['customer_id'], FREE_DRINK_COST]);
    if ($spent->rowCount() === 0) {
        fail(409, 'You need ' . FREE_DRINK_COST . ' points for a free drink.', 'usePoints');
    }
}
$code = 'ORD-' . strtoupper(bin2hex(random_bytes(5))); // random, so nobody can guess another customer's order
try {
    q('INSERT INTO customer_orders (order_code, request_key, customer_id, full_name, email, contactnum, address, notes, paymethod, discount, total, loyalpts_used, order_placed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [$code, $key, $customer['customer_id'] ?? null, $name, $email, $contact, $address, $notes, $pay, $discount, $total, $redeem ? FREE_DRINK_COST : 0, date('Y-m-d H:i:s')]);
} catch (PDOException $e) {
    $pdo->rollBack(); // also gives back any points just taken
    if ($first = $placed()) { // the same checkout arrived twice at the same moment, and the other one won
        reply(200, ['id' => $first]);
    }
    throw $e;
}
$order_id = $pdo->lastInsertId();
foreach ($rows as $r) {
    q('INSERT INTO item_orders (corder_id, menu_id, item_name, size, sweetlvl, addons1, addons2, quantity, unit_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [$order_id, ...$r]);
}
$pdo->commit();
reply(201, ['id' => $code]);

<?php
// POST: one review per delivered order.
require __DIR__ . '/lib.php';

if (!is_post()) {
    fail(405, 'Use POST for this.');
}
$code = body()['code'] ?? '';
$rating = body()['rating'] ?? 0;
if (!is_int($rating) || $rating < 1 || $rating > 5) {
    fail(422, 'Choose a rating from 1 to 5.', 'rating');
}
$comment = text('comment', 'Comment', 0, 500);
$order = is_string($code) ? q("SELECT corders_id FROM customer_orders WHERE order_code = ? AND status = 'delivered'", [$code])->fetch() : false;
if (!$order) {
    fail(409, 'You can review an order once it is delivered.');
}
$done = q('INSERT IGNORE INTO reviews (corder_id, rating, comment, created_at) VALUES (?, ?, ?, ?)', [$order['corders_id'], $rating, $comment, date('Y-m-d H:i:s')]);
$done->rowCount() ? reply(201, ['ok' => true]) : fail(409, 'You already reviewed this order.');

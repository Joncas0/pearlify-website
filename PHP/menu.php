<?php
// GET: drinks on sale, best sellers, add-ons and the ordering rules.
require __DIR__ . '/lib.php';

reply(200, [
    'drinks' => q('SELECT slug AS id, menu_name AS name, category, base_price AS price, image FROM menu WHERE is_available = 1 ORDER BY menu_id')->fetchAll(),
    // Most sold first. A new shop has no sales yet, so ties fall back to the menu order.
    'best' => q("SELECT m.slug FROM menu m LEFT JOIN item_orders i ON i.menu_id = m.menu_id
                 LEFT JOIN customer_orders o ON o.corders_id = i.corder_id AND o.status <> 'cancelled'
                 WHERE m.is_available = 1 GROUP BY m.menu_id, m.slug
                 ORDER BY SUM(CASE WHEN o.corders_id IS NULL THEN 0 ELSE i.quantity END) DESC, m.menu_id LIMIT 4")->fetchAll(PDO::FETCH_COLUMN),
    'addons' => q('SELECT ao_name AS name, price FROM addons ORDER BY addons_id')->fetchAll(),
    'sizes' => SIZE_UPCHARGE,
    'sweetness' => SWEETNESS,
    'limits' => ['addons' => MAX_ADDONS, 'perItem' => MAX_PER_ITEM, 'perOrder' => MAX_PER_ORDER, 'freeDrinkPoints' => FREE_DRINK_COST],
]);

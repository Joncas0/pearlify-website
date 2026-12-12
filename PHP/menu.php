<?php
// GET: drinks on sale, add-ons and the ordering rules.
require __DIR__ . '/lib.php';

reply(200, [
    'drinks' => q('SELECT slug AS id, menu_name AS name, category, base_price AS price, image FROM menu WHERE is_available = 1 ORDER BY menu_id')->fetchAll(),
    'addons' => q('SELECT ao_name AS name, price FROM addons ORDER BY addons_id')->fetchAll(),
    'sizes' => SIZE_UPCHARGE,
    'sweetness' => SWEETNESS,
    'limits' => ['addons' => MAX_ADDONS, 'perItem' => MAX_PER_ITEM, 'perOrder' => MAX_PER_ORDER, 'freeDrinkPoints' => FREE_DRINK_COST],
]);

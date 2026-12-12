select * from websys_database.menu;
INSERT INTO websys_database.menu(menu_id, menu_name, base_price) VALUES(1, "Pearly Milk Tea", 110),
(2, "Wintermelon Milk Tea", 110), (3, "Honey Lemon Juice", 115), (4, "Brown Sugar Milk Tea", 120),
(5, "Okinawa Milk Tea", 110), (6, "Caramel Milk Tea", 115), (7, "Chocolate Milk Tea", 115), (8, "Milk Tea Black & White Pearl", 120),
(9, "Thai Milk Tea", 120), (10, "Coffee Milk Tea", 130), (11, "Matcha Milk Tea", 130), (12, "Orea Milk Tea", 130),
(13, "Oreo Strawberry Milk Tea", 130), (14, "Oreo Vanilla Ice Smoothie", 130), (15, "Oreo Choco Ice Smoothie", 130),
(16, "Taro Milk Tea", 120), (17, "Mango Green Tea", 115), (18, "Peach Lychee Fruit Tea", 115);

SELECT * FROM websys_database.addons;

INSERT INTO websys_database.addons(addons_id, ao_name, price)
VALUES(1, 'Pearl', 15), (2, 'Coconut Jelly', 20), (3, 'Fruity Jelly', 20), (4, 'Pudding', 25);

SELECT * FROM websys_database.customers;
SELECT * FROM websys_database.menu;
SELECT * FROM websys_database.customer_orders;
SELECT * FROM websys_database.item_orders;
SELECT * FROM websys_database.addons;

UPDATE websys_database.item_orders SET addons1 = 1 WHERE itemorder_id = 14;
DELETE FROM websys_database.addons WHERE addons_id = 0;
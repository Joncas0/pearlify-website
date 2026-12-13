-- Pearlify database. Import this file once (phpMyAdmin or MySQL Workbench).
-- It creates its own database, `pearlify`, and never touches `websys_database`.
CREATE DATABASE IF NOT EXISTS pearlify CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE pearlify;

CREATE TABLE IF NOT EXISTS customers (
  customer_id INT AUTO_INCREMENT PRIMARY KEY,
  fname       VARCHAR(50)  NOT NULL,
  lname       VARCHAR(50)  NOT NULL,
  email       VARCHAR(100) NOT NULL UNIQUE,
  password    VARCHAR(255) NOT NULL,
  contactnum  CHAR(11)     NOT NULL,
  loyalpoints INT UNSIGNED NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admins (
  admin_id   INT AUTO_INCREMENT PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  email      VARCHAR(100) NOT NULL UNIQUE,
  password   VARCHAR(255) NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS menu (
  menu_id      INT AUTO_INCREMENT PRIMARY KEY,
  slug         VARCHAR(60)  NOT NULL UNIQUE,
  menu_name    VARCHAR(60)  NOT NULL,
  category     ENUM('classic','premium','oreo','fruity') NOT NULL,
  base_price   INT UNSIGNED NOT NULL,
  image        VARCHAR(120) NOT NULL,
  is_available TINYINT      NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS addons (
  addons_id INT AUTO_INCREMENT PRIMARY KEY,
  ao_name   VARCHAR(20)  NOT NULL UNIQUE,
  price     INT UNSIGNED NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_orders (
  corders_id    INT AUTO_INCREMENT PRIMARY KEY,
  order_code    CHAR(14)     NOT NULL UNIQUE,
  request_key   CHAR(32)     NULL UNIQUE, -- one per checkout, so a repeated "Place order" never makes a second order
  customer_id   INT          NULL,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL,
  contactnum    CHAR(11)     NOT NULL,
  address       VARCHAR(255) NOT NULL,
  notes         VARCHAR(300) NOT NULL DEFAULT '',
  paymethod     ENUM('cod','gcash') NOT NULL,
  status        ENUM('order_received','preparing','out_for_delivery','delivered','cancelled') NOT NULL DEFAULT 'order_received',
  discount      INT UNSIGNED NOT NULL DEFAULT 0,
  total         INT UNSIGNED NOT NULL,
  loyalpts_earn INT UNSIGNED NOT NULL DEFAULT 0,
  loyalpts_used INT UNSIGNED NOT NULL DEFAULT 0,
  order_placed  DATETIME     NOT NULL,
  preparing_at  DATETIME     NULL,
  out_at        DATETIME     NULL,
  delivered_at  DATETIME     NULL,
  cancelled_at  DATETIME     NULL,
  cancel_reason VARCHAR(40)  NULL,
  cancel_notes  VARCHAR(300) NULL,
  KEY order_placed_idx (order_placed),
  CONSTRAINT fk_customer_id FOREIGN KEY (customer_id) REFERENCES customers (customer_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS item_orders (
  itemorder_id INT AUTO_INCREMENT PRIMARY KEY,
  corder_id    INT NOT NULL,
  menu_id      INT NOT NULL,
  item_name    VARCHAR(60) NOT NULL, -- the name when it was sold, so renaming a drink never changes old receipts
  size         ENUM('Regular','Large') NOT NULL,
  sweetlvl     ENUM('0%','30%','50%','70%','100%') NOT NULL,
  addons1      INT NULL,
  addons2      INT NULL,
  quantity     TINYINT UNSIGNED NOT NULL,
  unit_price   INT UNSIGNED NOT NULL,
  CONSTRAINT fk_corder_id FOREIGN KEY (corder_id) REFERENCES customer_orders (corders_id) ON DELETE CASCADE,
  CONSTRAINT fk_menu_id   FOREIGN KEY (menu_id) REFERENCES menu (menu_id),
  CONSTRAINT fk_addons1   FOREIGN KEY (addons1) REFERENCES addons (addons_id),
  CONSTRAINT fk_addons2   FOREIGN KEY (addons2) REFERENCES addons (addons_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  review_id  INT AUTO_INCREMENT PRIMARY KEY,
  corder_id  INT NOT NULL UNIQUE,
  rating     TINYINT UNSIGNED NOT NULL,
  comment    VARCHAR(500) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL,
  CONSTRAINT fk_review_order FOREIGN KEY (corder_id) REFERENCES customer_orders (corders_id) ON DELETE CASCADE
);

-- Recent login tries, used to stop password guessing. Rows older than 15 minutes are removed.
CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_id INT AUTO_INCREMENT PRIMARY KEY,
  login_key  CHAR(64) NOT NULL,
  tried_at   DATETIME NOT NULL,
  KEY login_key_idx (login_key)
);

-- One waiting "forgot password" link per account. Only a hash of the link is stored.
CREATE TABLE IF NOT EXISTS password_resets (
  reset_id    INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT      NULL UNIQUE,
  admin_id    INT      NULL UNIQUE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  expires_at  DATETIME NOT NULL,
  CONSTRAINT fk_reset_customer FOREIGN KEY (customer_id) REFERENCES customers (customer_id) ON DELETE CASCADE,
  CONSTRAINT fk_reset_admin    FOREIGN KEY (admin_id) REFERENCES admins (admin_id) ON DELETE CASCADE
);

-- INSERT IGNORE: importing again never overwrites prices changed in the admin.
INSERT IGNORE INTO menu (menu_id, slug, menu_name, category, base_price, image) VALUES
(1,  'pearly-milk-tea',            'Pearly Milk Tea',                'classic', 110, 'media/drinks/pearly.webp'),
(2,  'wintermelon-milk-tea',       'Wintermelon Milk Tea',           'classic', 110, 'media/drinks/wintermelon.webp'),
(3,  'honey-lemon-juice',          'Honey Lemon Juice',              'fruity',  115, 'media/drinks/honey-lemon.webp'),
(4,  'brown-sugar-milk-tea',       'Brown Sugar Milk Tea',           'premium', 120, 'media/drinks/brown-sugar.webp'),
(5,  'okinawa-milk-tea',           'Okinawa Milk Tea',               'classic', 110, 'media/drinks/okinawa.webp'),
(6,  'caramel-milk-tea',           'Caramel Milk Tea',               'classic', 115, 'media/drinks/caramel.webp'),
(7,  'chocolate-milk-tea',         'Chocolate Milk Tea',             'classic', 115, 'media/drinks/chocolate.webp'),
(8,  'milk-tea-black-white-pearl', 'Milk Tea Black and White Pearl', 'premium', 120, 'media/drinks/black-white-pearl.webp'),
(9,  'thai-milk-tea',              'Thai Milk Tea',                  'premium', 120, 'media/drinks/thai.webp'),
(10, 'coffee-milk-tea',            'Coffee Milk Tea',                'premium', 130, 'media/drinks/coffee.webp'),
(11, 'matcha-milk-tea',            'Matcha Milk Tea',                'premium', 130, 'media/drinks/matcha.webp'),
(12, 'oreo-milk-tea',              'Oreo Milk Tea',                  'oreo',    130, 'media/drinks/oreo.webp'),
(13, 'oreo-strawberry-milk-tea',   'Oreo Strawberry Milk Tea',       'oreo',    130, 'media/drinks/oreo-strawberry.webp'),
(14, 'oreo-vanilla-smoothie',      'Oreo Vanilla Ice Smoothie',      'oreo',    130, 'media/drinks/oreo-vanilla.webp'),
(15, 'oreo-choco-smoothie',        'Oreo Choco Ice Smoothie',        'oreo',    130, 'media/drinks/oreo-choco.webp'),
(16, 'taro-milk-tea',              'Taro Milk Tea',                  'fruity',  120, 'media/drinks/taro.webp'),
(17, 'mango-green-tea',            'Mango Green Tea',                'fruity',  115, 'media/drinks/mango.webp'),
(18, 'peach-lychee-tea',           'Peach Lychee Fruit Tea',         'fruity',  115, 'media/drinks/peach-lychee.webp');

INSERT IGNORE INTO addons (addons_id, ao_name, price) VALUES
(1, 'Pearl', 15), (2, 'Coconut Jelly', 20), (3, 'Fruity Jelly', 20), (4, 'Pudding', 25);

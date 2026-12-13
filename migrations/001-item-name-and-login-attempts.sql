-- Migration 001. For a `pearlify` database imported before December 13, 2026, 12:20 PM.
-- Safe to run more than once: every step checks first, and nothing is dropped or deleted.
-- Works on MariaDB 10.4 (XAMPP) and MySQL 8 or newer. A new database from pearlify.sql does not need it.
USE pearlify;

-- 1. item_orders.item_name: the name a drink had when it was sold, so renaming a drink never changes old receipts
SET @step = IF(
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'item_orders' AND column_name = 'item_name') = 0,
  'ALTER TABLE item_orders ADD COLUMN item_name VARCHAR(60) NULL AFTER menu_id',
  'DO 0');
PREPARE step FROM @step;
EXECUTE step;
DEALLOCATE PREPARE step;

-- Orders from before this column get the name the drink has now, the closest record there is
UPDATE item_orders i JOIN menu m ON m.menu_id = i.menu_id SET i.item_name = m.menu_name WHERE i.item_name IS NULL OR i.item_name = '';

ALTER TABLE item_orders MODIFY COLUMN item_name VARCHAR(60) NOT NULL;

-- 2. login_attempts: recent login tries, used to stop password guessing
CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_id INT AUTO_INCREMENT PRIMARY KEY,
  login_key  CHAR(64) NOT NULL,
  tried_at   DATETIME NOT NULL,
  KEY login_key_idx (login_key)
);

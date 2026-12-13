-- Migration 002. Run after 001. Safe to run more than once. MariaDB 10.4 and MySQL 8 or newer.
-- customer_orders.request_key: the browser sends one key per checkout, so pressing "Place order" again after
-- a lost connection finds the first order instead of making a second one. Older orders keep NULL.
USE pearlify;

SET @step = IF(
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'customer_orders' AND column_name = 'request_key') = 0,
  'ALTER TABLE customer_orders ADD COLUMN request_key CHAR(32) NULL AFTER order_code',
  'DO 0');
PREPARE step FROM @step;
EXECUTE step;
DEALLOCATE PREPARE step;

SET @step = IF(
  (SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'customer_orders' AND index_name = 'request_key') = 0,
  'ALTER TABLE customer_orders ADD UNIQUE KEY request_key (request_key)',
  'DO 0');
PREPARE step FROM @step;
EXECUTE step;
DEALLOCATE PREPARE step;

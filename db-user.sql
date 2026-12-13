-- Gives the website its own MySQL login that can do only what the site needs, instead of using root.
-- Run once as root, after pearlify.sql. First replace CHANGE_THIS_PASSWORD (4 places) with a long random password,
-- then put the same password in PHP/config.php. Do not save the real password in this file.
CREATE USER IF NOT EXISTS 'pearlify_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';
CREATE USER IF NOT EXISTS 'pearlify_app'@'127.0.0.1' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';
ALTER USER 'pearlify_app'@'localhost' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';
ALTER USER 'pearlify_app'@'127.0.0.1' IDENTIFIED BY 'CHANGE_THIS_PASSWORD';

-- The site reads everything, but it can never delete an order, a customer, a drink or a review,
-- and it can never change the tables themselves.
GRANT SELECT ON pearlify.* TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, UPDATE ON pearlify.customers TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, UPDATE ON pearlify.customer_orders TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, UPDATE ON pearlify.menu TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT ON pearlify.item_orders TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT ON pearlify.reviews TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, UPDATE, DELETE ON pearlify.admins TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, DELETE ON pearlify.login_attempts TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';
GRANT INSERT, DELETE ON pearlify.password_resets TO 'pearlify_app'@'localhost', 'pearlify_app'@'127.0.0.1';

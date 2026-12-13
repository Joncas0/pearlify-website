-- Migration 003. Run after 002. Safe to run more than once. MariaDB 10.4 and MySQL 8 or newer.
-- password_resets: one waiting "forgot password" link per account. Only a hash of the link is stored, so a copy
-- of the database cannot be used to change anyone's password. A row belongs to a customer or to an admin.
USE pearlify;

CREATE TABLE IF NOT EXISTS password_resets (
  reset_id    INT AUTO_INCREMENT PRIMARY KEY,
  customer_id INT      NULL UNIQUE,
  admin_id    INT      NULL UNIQUE,
  token_hash  CHAR(64) NOT NULL UNIQUE,
  expires_at  DATETIME NOT NULL,
  CONSTRAINT fk_reset_customer FOREIGN KEY (customer_id) REFERENCES customers (customer_id) ON DELETE CASCADE,
  CONSTRAINT fk_reset_admin    FOREIGN KEY (admin_id) REFERENCES admins (admin_id) ON DELETE CASCADE
);

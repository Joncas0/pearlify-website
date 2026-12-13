# Database

The site uses one database, `pearlify`, with nine tables. It is tested on MariaDB 10.4 (the one in XAMPP) and MySQL 9.7.

![Tables and their relationships](erd.png)

The same diagram is in `webSysERD.mwb`, which opens in MySQL Workbench.

| Table | What a row is | Connected to |
|---|---|---|
| `customers` | A person with an account and their loyalty points | |
| `admins` | A staff account | |
| `menu` | A drink, its series, price and photo. Hidden drinks stay here with `is_available = 0` | |
| `addons` | An extra, such as Pearl | |
| `customer_orders` | One order: who, where, payment choice, stage, and when each stage happened | A customer, or none for a guest |
| `item_orders` | One drink inside an order, with the name and price it had when it was sold | One order, one drink, up to two add-ons |
| `reviews` | The rating of a delivered order, at most one per order | One order |
| `password_resets` | A waiting "forgot password" link, at most one per account. Only a hash is stored | One customer or one admin |
| `login_attempts` | A login try from the last 15 minutes. Rows delete themselves | |

`webSysDatabase.sql` is the original class file for `websys_database`. The site does not use it.

## New install

Import `pearlify.sql` in phpMyAdmin or MySQL Workbench. It creates the database, the tables and the 18 drinks. Importing it again is safe: it never overwrites prices or orders.

## Updating an older `pearlify` database

1. Make a backup. In phpMyAdmin: choose `pearlify`, then **Export**. Or in PowerShell:
   ```powershell
   C:\xampp\mysql\bin\mysqldump.exe -u root --single-transaction --result-file=backups\pearlify.sql pearlify
   ```
   The `backups` folder is never uploaded to GitHub, because a backup can hold customer data.
2. Import the files in `migrations` in order: `001`, `002`, `003`.

Every migration checks what is already there, so running one twice changes nothing. None of them drops a table or deletes a row.

| File | Adds |
|---|---|
| `001-item-name-and-login-attempts.sql` | `item_orders.item_name`, `login_attempts` |
| `002-no-duplicate-orders.sql` | `customer_orders.request_key` |
| `003-password-resets.sql` | `password_resets` |

## The site's own login

`db-user.sql` creates `pearlify_app`, a MySQL login that can do only what the site needs. It can not delete orders, customers, drinks or reviews, can not change tables, and can not see other databases. Follow the steps at the top of that file, then put the login in `PHP/config.php`.

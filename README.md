# Pearlify

Online ordering site for a milk tea shop in Pasay City, with an admin side. Plain HTML, CSS and JavaScript, a PHP API and MySQL.

## What it does

- **Customers:** browse 18 drinks, choose size, sweetness and add-ons, order as a guest or with an account, track the order, earn and use loyalty points, leave a review.
- **Admins:** move orders from new to delivered, cancel with a reason, edit drinks and prices, and see sales, reviews, customers and other admins.

## Setup

Needs XAMPP (PHP 8.1 or newer) and MySQL 8 or MariaDB.

1. Import `pearlify.sql` in MySQL Workbench or phpMyAdmin. It creates a database named `pearlify`.
2. Copy `PHP/config.sample.php` to `PHP/config.php` and fill in your MySQL username and password.
3. Start the site from the project folder:
   ```
   C:\xampp\php\php.exe -S localhost:8000
   ```
   Or copy the folder into `C:\xampp\htdocs` and start Apache.
   Use Apache when other devices need to open the site. Its `.htaccess` keeps the database file, git history and notes private. The command above is only reachable from your own PC.
4. Open <http://localhost:8000>.
5. Open <http://localhost:8000/HTML/admin-login.html> and create the first admin. Do this right after importing, because the form is open to anyone until an admin exists.

Double-clicking an HTML file does not work. The pages need the PHP server.

## Folders

| Folder | Contents |
|---|---|
| `HTML/` | Pages. `header.html`, `footer.html` and `admin-sidebar.html` are loaded into the others |
| `CSS/` | `base.css` is shared by every page, `admin.css` by the admin pages |
| `JS/` | `app.js` is shared by every page, `admin.js` by the admin pages |
| `PHP/` | JSON API. `lib.php` holds the database connection, input checks and shop rules |
| `media/` | Images, fonts and icons |
| `tests/` | API checks |

## Security

- Prices, points and order stages are worked out on the server. The browser only sends choices.
- Passwords are stored with bcrypt. Five wrong tries lock that email for 15 minutes, and changing a password logs out every other device.
- Every admin action checks the admin login on the server.
- Before going public: use HTTPS, give the site its own MySQL user instead of `root`, and add a captcha to the login.

## Shop rules

₱25 more for Large. Up to 2 add-ons per drink, 10 of the same drink and 20 drinks per order. Every ₱100 spent earns 1 point once the order is delivered. 10 points pay for the base price of the lowest-priced drink in an order. Change these at the top of `PHP/lib.php`.

## Tests

`node tests/api-test.mjs http://localhost:8000` checks prices, points, order stages and access. It writes test orders, so run it only on a fresh database.

## Credits

Fonts: Lilita One and Onest (SIL Open Font License). Icons: Lucide (ISC License).

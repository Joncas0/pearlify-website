# Pearlify

Online ordering site for a milk tea shop in Pasay City, with an admin side. Plain HTML, CSS and JavaScript, a PHP API and MySQL.

## What it does

- **Customers:** browse 18 drinks, choose size, sweetness and add-ons, order as a guest or with an account, track the order, earn and use loyalty points, leave a review.
- **Admins:** move orders from new to delivered, cancel with a reason, edit drinks and prices, and see sales, reviews, customers and other admins.

## Setup

Needs XAMPP with PHP 8.1 or newer. Its MariaDB 10.4 works, and so does MySQL 8 or newer.

1. Start MySQL in the XAMPP control panel.
2. Import `pearlify.sql` in phpMyAdmin or MySQL Workbench. It creates a database named `pearlify`. Already have an older one? Follow [docs/database.md](docs/database.md#updating-an-older-pearlify-database) instead.
3. Copy `PHP/config.sample.php` to `PHP/config.php` and fill in the MySQL login. [docs/database.md](docs/database.md#the-sites-own-login) shows how to give the site its own limited login instead of `root`.
4. Start the site from the project folder:
   ```powershell
   C:\xampp\php\php.exe -S localhost:8000
   ```
5. Open <http://localhost:8000/HTML/admin-login.html> and create the first admin. Do this right away: the form is open to anyone until an admin exists, and closed after that.
6. The shop is at <http://localhost:8000>.

Double-clicking an HTML file does not work. The pages need the PHP server.

**On a phone or another computer:** copy the folder into `C:\xampp\htdocs\pearlify`, start Apache, and open `http://` + this computer's IP address + `/pearlify` on the same Wi-Fi. Use Apache for this, because its `.htaccess` keeps the database file, backups and git history private.

## More

- [docs/database.md](docs/database.md): tables, ERD, updating an old database, the limited login
- [docs/testing.md](docs/testing.md): how to run the checks, and what they cover
- [docs/deployment.md](docs/deployment.md): HTTPS, email, captcha and going online
- [docs/gcash.md](docs/gcash.md): what real GCash payments need

## Folders

| Folder | Contents |
|---|---|
| `HTML/` | Pages. `header.html`, `footer.html` and `admin-sidebar.html` are loaded into the others |
| `CSS/` | `base.css` is shared by every page, `admin.css` by the admin pages |
| `JS/` | `app.js` is shared by every page, `admin.js` by the admin pages |
| `PHP/` | JSON API. `lib.php` holds the database connection, input checks and shop rules. `vendor/` holds PHPMailer |
| `media/` | Images, fonts and icons |
| `migrations/` | Updates for an older database, safe to run again |
| `docs/` | Guides and the ERD picture |
| `tests/` | API and browser checks |

## Security

- Prices, points and order stages are worked out on the server. The browser only sends choices.
- Passwords are stored with bcrypt. Five wrong tries lock that email for 15 minutes, and changing a password logs out every other device.
- Every admin action checks the admin login on the server.
- "Forgot password" links work once, for 30 minutes, and the page never reveals who has an account.
- Pressing "Place order" twice, or again after a lost connection, makes one order.
- Before going public, follow [docs/deployment.md](docs/deployment.md).

## Shop rules

₱25 more for Large. Up to 2 add-ons per drink, 10 of the same drink and 20 drinks per order. Every ₱100 spent earns 1 point once the order is delivered. 10 points pay for the base price of the lowest-priced drink in an order. Change these at the top of `PHP/lib.php`.

## Credits

Home page photos, free to use under the [Unsplash](https://unsplash.com/license) and [Pexels](https://www.pexels.com/license/) licenses:

| File in `media/home/` | Photo |
|---|---|
| `hero`, `hero-tall` | [Najib Chari](https://unsplash.com/photos/AL3uWJvhfWE), backdrop recolored and widened |
| `foam` | [Najib Chari](https://unsplash.com/photos/yS2s4DRtRLM), backdrop recolored and widened |
| `pearls` | [Amar Preciado](https://www.pexels.com/photo/drink-in-a-glass-8911656/), red seat recolored |
| `classic` | [Jamie Trinh](https://unsplash.com/photos/3aW7M1tca1Y) |
| `premium` | [Inc inductgroup](https://unsplash.com/photos/O8hI57L4C_w) |
| `oreo` | [Pranav Kumar Jain](https://unsplash.com/photos/NyHDsR7zEgY) |
| `fruity` | [Sam Hojati](https://unsplash.com/photos/lw8GflbJwLc) |

Fonts: Lilita One and Onest (SIL Open Font License). Icons: Lucide (ISC License). Email: PHPMailer (LGPL 2.1).

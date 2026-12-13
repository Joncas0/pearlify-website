# Putting the site online

The site is ready for a class demo on one computer. Real customers need these as well.

| Needed | Why | Where |
|---|---|---|
| Hosting with PHP 8.1 or newer, MySQL or MariaDB, and Apache | `.htaccess` keeps private files private. On nginx the same rules must be written again | Any PHP host |
| A domain with HTTPS | Passwords and addresses must not travel in plain text | Most hosts include a free Let's Encrypt certificate |
| Its own database login | A leaked password then can not delete or read more than the site can | `db-user.sql` |
| Email (SMTP) | "Forgot password" | `mail` in `PHP/config.php` |
| Captcha keys | Slows down robots that guess passwords or make fake accounts | `captcha` in `PHP/config.php` |

## Steps

1. Upload everything except `.git`, `.claude`, `.impeccable`, `backups`, `tests`, `docs` and personal files.
2. Import `pearlify.sql`, then run `db-user.sql` with a new password.
3. Copy `PHP/config.sample.php` to `PHP/config.php` and fill it in. Set `site_url` to the real `https://` address, since emailed links use it.
4. Open `/HTML/admin-login.html` right away and create the first admin. The form closes as soon as one exists.
5. Check that `/PHP/config.php`, `/pearlify.sql` and `/.git/config` do not show anything.

## HTTPS

The code needs no change: on HTTPS the login cookie is marked secure by itself. When the certificate works, add this under `RewriteEngine On` in `.htaccess` to send everyone to the safe address:

```apache
RewriteCond %{HTTPS} !=on
RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [R=301,L]
```

Do not add it on a computer with XAMPP. The certificate that comes with XAMPP expired in 2019, so browsers warn about it, and the rule would affect every visit on that computer.

## Email

Any SMTP account works. With Gmail, turn on 2-step verification, create an **app password**, and use it instead of the normal password:

```php
'mail' => ['host' => 'smtp.gmail.com', 'port' => 587, 'user' => 'you@gmail.com', 'pass' => 'app password', 'from' => 'you@gmail.com'],
```

The "Forgot password?" links appear on both login pages once this is set. Links work once, for 30 minutes. The page always says a link is on its way, even when sending fails, so after setting this up ask for a link yourself. If it does not arrive, the reason is in the PHP or Apache error log.

## Captcha

Create a free Turnstile widget at [dash.cloudflare.com](https://dash.cloudflare.com), add the site's domain, and copy the two keys:

```php
'captcha' => ['site_key' => '...', 'secret' => '...'],
```

It then protects log in, sign up, admin log in and forgot password. It needs internet, so leave it off for an offline demo.

## Not built

Real GCash payments. See [gcash.md](gcash.md).

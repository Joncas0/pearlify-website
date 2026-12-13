# Testing

The checks place real orders, so they need their own database. Run everything from the project folder in PowerShell. They need Node.js 20 or newer.

## 1. Make a database just for testing

```powershell
"DROP DATABASE IF EXISTS pearlify_check;`n" + ((Get-Content pearlify.sql -Raw) -replace '(EXISTS|USE) pearlify', '$1 pearlify_check') | Set-Content check.sql -Encoding ascii
```
```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root < check.sql"
```

## 2. Start a second copy of the site that uses it

```powershell
(Get-Content PHP\config.sample.php -Raw) -replace "'pearlify'", "'pearlify_check'" | Set-Content PHP\config.check.php -Encoding ascii
```
```powershell
$env:PEARLIFY_CONFIG = "$PWD\PHP\config.check.php"; C:\xampp\php\php.exe -S localhost:8001
```

## 3. Run the checks in another window

Each one expects a fresh database, so repeat step 1 before the next.

```powershell
node tests/api-test.mjs http://localhost:8001
```
```powershell
npm install --no-save playwright-core; node tests/browser-test.mjs http://localhost:8001
```

| File | Covers |
|---|---|
| `tests/api-test.mjs` | Prices, limits, points, order stages, duplicate orders, who may see what, password guessing, sessions. With a mail port it also covers "forgot password" |
| `tests/browser-test.mjs` | Real clicks in Chrome: sign up, menu, cart, checkout, a lost connection, live tracking, review, sold-out drink, cancel, dashboard, expired logins |

`check.sql`, `PHP/config.check.php` and `node_modules` are ignored by git and can be deleted afterwards.

<?php
// Copy this file to config.php and fill in your own MySQL login. Use the login from db-user.sql instead of root.
// config.php is in .gitignore, so your password never reaches GitHub.
return [
    'host' => '127.0.0.1',
    'port' => 3306,
    'user' => 'root',
    'pass' => '',
    'name' => 'pearlify',

    // The address people type to open the site. Used in emailed links.
    'site_url' => 'http://localhost:8000',

    // "Forgot password" appears on the login pages once this is filled in. For Gmail, use an app password:
    // 'mail' => ['host' => 'smtp.gmail.com', 'port' => 587, 'user' => 'you@gmail.com', 'pass' => 'app password', 'from' => 'you@gmail.com'],
    'mail' => null,

    // Cloudflare Turnstile, a free captcha for the login, sign-up and forgot password forms:
    // 'captcha' => ['site_key' => '...', 'secret' => '...'],
    'captcha' => null,
];

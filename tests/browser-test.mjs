// Orders, tracks and manages drinks through the real pages, with real clicks, like a customer and an admin would.
// It writes test data, so point it at a server that uses an empty copy of the database:
//   npm install --no-save playwright-core
//   node tests/browser-test.mjs http://localhost:8001
// Uses the Chrome on this computer. Set CHROME_PATH for another one.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = `${process.argv[2] ?? 'http://localhost:8001'}/HTML/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
const problems = [];

async function person(viewport = { width: 390, height: 844 }) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on('dialog', (d) => d.accept());
  const go = (path) => page.goto(base + path, { waitUntil: 'networkidle' });
  const text = (selector) => page.locator(selector).first().innerText();
  return { page, context, go, text };
}
const step = (name) => console.log(`  ok  ${name}`);
const pick = (who, input) => who.page.locator(`label:has(${input})`).click(); // the real input is drawn by its label
const submit = (page, form) => page.click(`${form} [type=submit]`);

const admin = await person({ width: 1280, height: 900 });
const ana = await person();
const guest = await person();

// ---------- First admin ----------
await admin.go('admin-login.html');
assert.equal(await admin.text('#title'), 'Create the first admin', 'Run this on an empty database');
await admin.page.fill('#name', 'Test Admin');
await admin.page.fill('#email', 'admin@example.com');
await admin.page.fill('#password', 'testing-only');
await submit(admin.page, '#sign-in');
await admin.page.waitForURL('**/admin-dashboard.html');
await admin.page.waitForSelector('.empty');
step('first admin created, empty dashboard explains itself');

// ---------- Customer account ----------
await ana.go('account.html#join');
await submit(ana.page, '#join');
assert.equal(await ana.page.locator('#join .field-error').count(), 5, 'every empty field is named at once');
for (const [id, value] of [['fname', 'Ana'], ['lname', 'Cruz'], ['join-email', 'ana@example.com'], ['join-contact', '0917 123 4567'], ['join-password', 'first-pass-1']]) await ana.page.fill(`#${id}`, value);
await submit(ana.page, '#join');
await ana.page.waitForSelector('#account h1');
assert.equal(await ana.text('#account h1'), 'Hi, Ana');
step('sign up, with every mistake shown at once');

await ana.page.click('text=Edit my details');
await ana.page.fill('#my-fname', 'Anna');
await submit(ana.page, '#details');
await ana.page.waitForFunction(() => document.querySelector('#account h1')?.textContent === 'Hi, Anna');
await ana.page.click('text=Change my password');
await ana.page.fill('#current', 'not-my-password');
await ana.page.fill('#new-password', 'second-pass-2');
await submit(ana.page, '#password');
await ana.page.waitForSelector('#password .field-error');
await ana.page.fill('#current', 'first-pass-1');
await submit(ana.page, '#password');
await ana.page.waitForFunction(() => document.querySelector('#saved').textContent.includes('changed'));
await ana.page.click('#logout');
await ana.page.waitForSelector('#login');
await ana.page.fill('#login-email', 'ana@example.com');
await ana.page.fill('#login-password', 'first-pass-1');
await submit(ana.page, '#login');
await ana.page.waitForSelector('#login .field-error');
await ana.page.fill('#login-password', 'second-pass-2');
await submit(ana.page, '#login');
await ana.page.waitForSelector('#account h1');
step('edit details, change password, log out, old password refused, log in');

// ---------- Menu, product, cart ----------
await ana.go('menu.html');
assert.equal(await ana.page.locator('.shelf-item').count(), 18);
await ana.page.click('[data-series=oreo]');
assert.equal(await ana.page.locator('.series:visible .shelf-item').count(), 4);
await ana.page.click('.series:visible .shelf-item >> text=Oreo Milk Tea');
await ana.page.waitForSelector('#price');
await pick(ana, '[name=size][value=Large]');
await pick(ana, '[name=sugar][value="30%"]');
await pick(ana, '[name=addons][value=Pearl]');
await pick(ana, '[name=addons][value=Pudding]');
assert.ok(await ana.page.locator('[name=addons][value="Coconut Jelly"]').isDisabled(), 'a third add-on is not possible');
await ana.page.click('[aria-label="One more"]');
assert.equal(await ana.text('#price'), '₱390'); // (130 + 25 + 15 + 25) x 2
await ana.page.click('.buy .btn');
await ana.go('product.html?id=pearly-milk-tea');
await ana.page.click('.buy .btn');
assert.equal(await ana.text('#cart-count'), '3');
await ana.go('cart.html');
assert.equal(await ana.text('.grand .num'), '₱500');
await ana.page.locator('[aria-label="One more"]').nth(1).click();
assert.equal(await ana.text('.grand .num'), '₱610');
await ana.page.locator('[data-remove]').nth(1).click();
assert.equal(await ana.text('.grand .num'), '₱390');
step('filter the menu, choose options, change quantity, remove, totals are right');

// ---------- Checkout ----------
await ana.page.click('text=Check out');
await ana.page.waitForSelector('#checkout:visible');
assert.equal(await ana.page.inputValue('#name'), 'Anna Cruz');
await ana.page.fill('#contact', 'abc');
await ana.page.click('#place-order');
assert.equal(await ana.page.locator('.field-error').count(), 2, 'bad number and missing address');
await ana.page.fill('#contact', '09171234567');
await ana.page.fill('#address', '12 Roxas Boulevard, Pasay City');
await ana.page.reload({ waitUntil: 'networkidle' });
assert.equal(await ana.text('.grand .num'), '₱390', 'a refresh keeps the cart');
await ana.page.fill('#address', '12 Roxas Boulevard, Pasay City');

// The order reaches the shop but the reply is lost. Trying again must not order twice.
await ana.page.route('**/PHP/orders.php', async (route) => { await route.fetch(); await route.abort(); }, { times: 1 });
await ana.page.click('#place-order');
await ana.page.waitForSelector('[data-form-error] .notice');
await ana.page.click('#place-order');
await ana.page.waitForURL('**/order-status.html?orderId=*');
await ana.page.waitForSelector('.tracker .now');
const order = new URL(ana.page.url()).searchParams.get('orderId');
await ana.go('account.html');
assert.equal(await ana.page.locator('.history li').count(), 1, 'one order, not two');
assert.ok(await ana.page.locator('#cart-count').isHidden());
step(`order placed once even though the first reply was lost: ${order}`);

// ---------- Admin moves it along while the customer watches ----------
await ana.go(`order-status.html?orderId=${order}`);
await admin.go('admin-orders.html');
assert.match(await admin.text('.order'), /Anna Cruz[\s\S]*2 × Oreo Milk Tea[\s\S]*Cash on delivery[\s\S]*₱390/);
for (const [button, stage, title] of [['Start preparing', 'Preparing', 'Your drinks are being made'], ['Send out', 'Out for delivery', 'Your order is on the way'], ['Mark as delivered', 'Delivered', 'Delivered. Enjoy your milk tea']]) {
  await admin.page.locator(`[data-id="${order}"] >> text=${button}`).click();
  await admin.page.waitForFunction((s) => document.querySelector('#toast').textContent.includes(s.toLowerCase()), stage);
  await ana.page.waitForFunction((t) => document.querySelector('h1')?.textContent === t, title, { timeout: 20000 });
  if (stage !== 'Delivered') await admin.page.click(`.tabs >> text=${stage}`);
}
step('customer page follows every stage by itself');

await pick(ana, '[name=rating][value="5"]');
await ana.page.fill('#comment', 'Sakto ang tamis!');
await submit(ana.page, '#review');
await ana.page.waitForSelector('.stars.given');
await admin.go('admin-reviews.html');
assert.match(await admin.text('#reviews'), /Anna Cruz[\s\S]*Sakto ang tamis!/);
await admin.go('admin-users.html');
assert.match(await admin.text('#users tbody tr'), /Anna Cruz[\s\S]*1[\s\S]*₱390[\s\S]*3/); // 1 order, ₱390, 3 points
step('review, customer record and points reach the admin');

// ---------- Guest, sold-out drink, cancelled order ----------
await guest.go('product.html?id=matcha-milk-tea');
await guest.page.click('.buy .btn');
await admin.go('admin-drinks.html');
await admin.page.locator('tr', { hasText: 'Matcha Milk Tea' }).locator('[data-toggle]').click();
await admin.page.waitForFunction(() => document.querySelector('#toast').textContent.includes('off the menu'));
await guest.go('cart.html');
assert.match(await guest.text('.cart-item'), /Matcha Milk Tea[\s\S]*No longer available/);
assert.equal(await guest.page.locator('text=Check out').count(), 0);
await guest.go('product.html?id=matcha-milk-tea');
assert.match(await guest.text('#main'), /We do not have that drink/);
await guest.go('cart.html');
await guest.page.click('[data-remove]');
assert.match(await guest.text('#cart'), /Your cart is empty/);
await guest.go('checkout.html');
assert.match(await guest.text('#checkout-state'), /Your cart is empty/);
step('sold-out drink and empty cart are explained, and cannot be ordered');

await guest.go('product.html?id=taro-milk-tea');
for (let i = 0; i < 9; i++) await guest.page.click('[aria-label="One more"]');
assert.ok(await guest.page.locator('[aria-label="One more"]').isDisabled(), 'ten is the limit');
await guest.page.click('.buy .btn');
await guest.page.click('.buy .btn');
assert.match(await guest.text('#status'), /up to 10/);
await guest.go('checkout.html');
for (const [id, value] of [['name', 'Ben Guest'], ['contact', '09180000000'], ['email', 'ben@example.com'], ['address', '8 Taft Avenue, Pasay City']]) await guest.page.fill(`#${id}`, value);
await pick(guest, '[value=gcash]');
await guest.page.dblclick('#place-order');
await guest.page.waitForSelector('.tracker .now');
await guest.go('order-status.html');
assert.match(await guest.text('.status-meta'), /ORD-/, 'a guest finds the order again later');
await admin.go('admin-orders.html');
assert.equal(await admin.page.locator('.order').count(), 1, 'a double click makes one order');
await admin.page.click('[data-cancel]');
await submit(admin.page, '#cancel-dialog');
assert.match(await admin.text('#cancel-dialog .field-error'), /Choose a reason/);
await admin.page.selectOption('#reason', 'out_of_stock');
await submit(admin.page, '#cancel-dialog');
await admin.page.waitForFunction(() => document.querySelector('#toast').textContent.includes('cancelled'));
await guest.page.waitForFunction(() => document.querySelector('h1').textContent === 'This order was cancelled', null, { timeout: 20000 });
step('guest order with GCash, double click, ten-drink limit, cancel with a reason');

// ---------- Dashboard ----------
await admin.go('admin-dashboard.html');
for (const period of ['today', 'week', 'month']) {
  await admin.page.selectOption('#period', period);
  await admin.page.waitForTimeout(400);
  assert.match(await admin.text('.stats'), /₱390[\s\S]*1[\s\S]*₱390/, `${period}: cancelled orders are left out`);
}
assert.match(await admin.text('.ranked'), /Oreo Milk Tea[\s\S]*2 sold/);
await guest.go('index.html');
assert.equal(await guest.text('#best b'), 'Oreo Milk Tea');
step('today, 7 days and 30 days add up, and Home shows the real best seller');

// ---------- Home ----------
const { drinks } = await guest.page.evaluate(() => loadMenu());
const shown = drinks.find((d) => d.id === 'brown-sugar-milk-tea');
assert.equal(await guest.text('#hero-drink'), `${shown.name} ₱${shown.price}`);
assert.match(await guest.text('.series-strip a[href$="#fruity"]'), /Fruity\s+4 drinks from ₱115/);
await guest.page.click('.series-strip a[href$="#fruity"]');
await guest.page.waitForURL('**/menu.html#fruity');
await guest.page.locator('.series:visible .shelf-item').first().waitFor();
assert.deepEqual(await guest.page.locator('.series:visible h2').allInnerTexts(), ['Fruity series']);
step('Home takes names and prices from the menu, and a series photo opens that series');

// ---------- Lost sessions ----------
await admin.context.clearCookies();
await admin.page.selectOption('#period', 'today');
await admin.page.waitForURL('**/admin-login.html');
await ana.go('product.html?id=taro-milk-tea');
await ana.page.click('.buy .btn');
await ana.go('checkout.html');
await ana.context.clearCookies();
await ana.page.fill('#address', '12 Roxas Boulevard, Pasay City');
await ana.page.click('#place-order');
await ana.page.waitForSelector('.tracker .now');
step('an expired admin session returns to the login, an expired customer can still order as a guest');

await browser.close();
assert.deepEqual(problems, [], 'no script errors on any page');
console.log('All browser checks passed.');

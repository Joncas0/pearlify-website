// Checks prices, points, order stages and access rules through the real API.
// It writes test data, so run it only on an empty copy of the database:
//   node tests/api-test.mjs http://localhost:8765
import assert from 'node:assert/strict';

const base = (process.argv[2] ?? 'http://localhost:8765') + '/PHP/';

function visitor() {
  let cookie = '';
  return async (path, data, headers = { 'X-Requested-With': 'pearlify' }) => {
    const res = await fetch(base + path, {
      method: data ? 'POST' : 'GET',
      headers: { ...headers, cookie, 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data),
    });
    for (const c of res.headers.getSetCookie()) cookie = c.split(';')[0];
    const text = await res.text();
    try { return { ...JSON.parse(text), status: res.status }; }
    catch { throw new Error(`${path} did not return JSON: ${text.slice(0, 300)}`); }
  };
}

const guest = visitor(), customer = visitor(), admin = visitor();
const details = { name: 'Ana Cruz', email: 'ana@example.com', contact: '0917 123 4567', address: '12 Roxas Blvd, Pasay City', payment: 'cod' };
const pearly = { id: 'pearly-milk-tea', size: 'Regular', sugar: '50%', addons: [], qty: 2 };
const order = (who, extra) => who('orders.php', { ...details, items: [pearly], total: 220, ...extra });
const points = async () => (await customer('auth.php')).customer.points;

assert.equal((await guest('auth.php')).needsAdmin, true, 'Run this on an empty database');
assert.equal((await guest('menu.php')).drinks.length, 18);

// Price: two drinks cost twice the price (this used to charge 440)
const first = await order(guest);
assert.equal(first.status, 201);
const saved = (await guest(`orders.php?code=${first.id}`)).order;
assert.equal(saved.total, 220);
assert.equal(saved.customer.phone, '09171234567');
assert.equal((await order(guest, { items: [{ ...pearly, size: 'Large', addons: ['Pearl', 'Pudding'], qty: 1 }], total: 175 })).status, 201);

// Pressing "Place order" again with the same key returns the first order instead of making a second one
const key = 'a'.repeat(32);
const twice = [await order(guest, { key }), await order(guest, { key })];
assert.equal(twice[1].id, twice[0].id);
assert.notEqual((await order(guest, { key: 'b'.repeat(32) })).id, twice[0].id);
assert.equal((await order(guest, { key: "' OR 1=1" })).status, 422);

// Bad input is refused, and the reply names the field
for (const [extra, status, field] of [
  [{ total: 1 }, 409, 'total'],
  [{ contact: 'abc' }, 422, 'contact'],
  [{ email: 'not-an-email' }, 422, 'email'],
  [{ address: 'x' }, 422, 'address'],
  [{ name: ['x'] }, 422, 'name'],
  [{ payment: 'free' }, 422, 'payment'],
  [{ items: [] }, 422],
  [{ items: ['x'] }, 409],
  [{ items: [{ ...pearly, qty: 11 }], total: 1210 }, 422],
  [{ items: [{ ...pearly, qty: -1 }], total: -110 }, 422],
  [{ items: [{ ...pearly, qty: 10 }, { ...pearly, size: 'Large', qty: 10 }, { ...pearly, sugar: '0%', qty: 1 }], total: 2560 }, 422],
  [{ items: [{ ...pearly, addons: ['Pearl', 'Pearl'] }], total: 280 }, 422],
  [{ items: [{ ...pearly, addons: ['Pearl', 'Pudding', 'Fruity Jelly'] }], total: 340 }, 422],
  [{ usePoints: true, total: 110 }, 401],
]) {
  const r = await order(guest, extra);
  assert.equal(r.status, status, JSON.stringify(extra));
  if (field) assert.equal(r.field, field);
}
assert.equal((await guest('orders.php', details, {})).status, 403, 'forged requests are blocked');

// Admin access
for (const path of ['orders', 'drinks', 'reviews', 'users', 'admins']) assert.equal((await guest(`admin.php?action=${path}`)).status, 401);
assert.equal((await admin('auth.php?action=admin_setup', { name: 'Boss', email: 'boss@example.com', password: 'short' })).status, 422);
assert.equal((await admin('auth.php?action=admin_setup', { name: 'Boss', email: 'boss@example.com', password: 'longenough' })).status, 200);
assert.equal((await guest('auth.php?action=admin_setup', { name: 'Thief', email: 't@example.com', password: 'longenough' })).status, 403);
assert.equal((await guest('auth.php?action=admin_login', { email: 'boss@example.com', password: 'wrong' })).status, 401);
const me = (await admin('admin.php?action=admins')).admins[0];
assert.equal((await admin('admin.php?action=admin_remove', { id: me.id })).status, 409);
assert.equal((await admin('admin.php?action=admin_remove', { id: String(me.id) })).status, 409);

// Accounts
const signup = { fname: 'Ana', lname: 'Cruz', email: 'Ana@Example.com', contact: '09171234567', password: 'longenough' };
assert.equal((await customer('auth.php?action=register', signup)).status, 200);
assert.equal((await guest('auth.php?action=register', signup)).status, 409);
assert.equal((await customer('admin.php?action=orders')).status, 401, 'a customer is not an admin');

// Stages: no skipping, points only on delivery
const advance = (id, from) => admin('admin.php?action=advance', { id, from });
async function deliver(id) {
  for (const s of ['order_received', 'preparing', 'out_for_delivery']) assert.equal((await advance(id, s)).status, 200);
}
const big = { items: [{ ...pearly, qty: 10 }], total: 1100 };
const paid = await order(customer, big);
assert.equal((await guest('reviews.php', { code: paid.id, rating: 5 })).status, 409, 'no review before delivery');
assert.equal((await advance(paid.id, 'order_received')).status, 200);
assert.equal((await advance(paid.id, 'order_received')).status, 409, 'two admins cannot skip a stage');
assert.equal(await points(), 0);
await advance(paid.id, 'preparing');
await advance(paid.id, 'out_for_delivery');
assert.equal(await points(), 11);
assert.equal((await admin('admin.php?action=cancel', { id: paid.id, reason: 'out_of_stock' })).status, 409);

// Points: a free drink costs 10, and cancelling gives them back
const free = await order(customer, { usePoints: true, total: 110 });
assert.equal(free.status, 201);
assert.equal(await points(), 1);
assert.equal((await order(customer, { usePoints: true, total: 110 })).status, 409);
assert.equal(await points(), 1);
assert.equal((await admin('admin.php?action=cancel', { id: free.id, reason: 'nope' })).status, 422);
assert.equal((await admin('admin.php?action=cancel', { id: free.id, reason: 'out_of_stock' })).status, 200);
assert.equal(await points(), 11);
assert.equal((await customer('orders.php?mine=1')).orders.length, 2);
assert.equal((await guest('orders.php?mine=1')).status, 401);

// Reviews: one per delivered order
assert.equal((await customer('reviews.php', { code: paid.id, rating: 6 })).status, 422);
assert.equal((await customer('reviews.php', { code: paid.id, rating: 5, comment: 'Masarap!' })).status, 201);
assert.equal((await customer('reviews.php', { code: paid.id, rating: 1 })).status, 409);

// Every admin list opens, with the right numbers
const ana0 = (await admin('admin.php?action=users')).users.find((u) => u.email === 'ana@example.com');
assert.deepEqual([ana0.name, ana0.orders, ana0.spent, ana0.points], ['Ana Cruz', 2, 1100, 11]);
assert.deepEqual((await admin('admin.php?action=reviews')).reviews.map((r) => [r.rating, r.comment]), [[5, 'Masarap!']]);
for (const period of ['today', 'week', 'month', 'all']) assert.equal((await admin(`admin.php?action=orders&period=${period}`)).status, 200);

// Hiding a drink takes it off the menu and blocks carts that still hold it
const drink = (await admin('admin.php?action=drinks')).drinks.find((d) => d.name === 'Pearly Milk Tea');
const edit = (extra) => admin('admin.php?action=drink', { ...drink, price: String(drink.price), available: '1', ...extra });
assert.equal((await edit({ available: '0' })).status, 200);
assert.equal((await guest('menu.php')).drinks.length, 17);
assert.equal((await order(guest)).status, 409);
assert.equal((await edit({ price: '1.5' })).status, 422);
assert.equal((await edit({ price: '150' })).status, 200);
assert.equal((await order(guest)).field, 'total', 'an old price is never charged silently');
assert.equal((await edit({})).status, 200);

// A receipt keeps the name the drink had when it was sold
const renamed = (await order(guest)).id;
assert.equal((await edit({ name: 'Ube Milk Tea' })).status, 200);
assert.equal((await guest(`orders.php?code=${renamed}`)).order.items[0].name, 'Pearly Milk Tea');
assert.equal((await edit({})).status, 200);

// Best sellers are counted from real orders, and never include a hidden drink
assert.equal((await guest('menu.php')).best[0], 'pearly-milk-tea');
for (let n = 0; n < 2; n++) assert.equal((await order(guest, { items: [{ ...pearly, id: 'mango-green-tea', qty: 10 }], total: 1150 })).status, 201);
assert.deepEqual((await guest('menu.php')).best.slice(0, 2), ['mango-green-tea', 'pearly-milk-tea']);
assert.equal((await edit({ available: '0' })).status, 200);
assert.ok(!(await guest('menu.php')).best.includes('pearly-milk-tea'));
assert.equal((await guest('menu.php')).best.length, 4);
assert.equal((await edit({})).status, 200);

// The dashboard warns about every new order, whatever period it shows
const waiting = (await admin('admin.php?action=orders&period=all')).orders.filter((o) => o.status === 'order_received').length;
assert.ok(waiting > 0);
assert.equal((await admin('admin.php?action=orders&period=today')).waiting, waiting);

// Account details and passwords
assert.equal((await guest('auth.php?action=details', { fname: 'X', lname: 'Y', contact: '09170000000' })).status, 401);
assert.equal((await customer('auth.php?action=details', { fname: 'Anna', lname: 'Cruz', contact: '123' })).field, 'contact');
assert.equal((await customer('auth.php?action=details', { fname: 'Anna', lname: 'Cruz', contact: '0918 000 1111' })).status, 200);
const profile = (await customer('auth.php')).customer;
assert.deepEqual([profile.fname, profile.contact, profile.freeDrinkPoints], ['Anna', '09180001111', 10]);
for (const [who, as, email, login] of [[customer, '', 'ana@example.com', 'login'], [admin, '&as=admin', 'boss@example.com', 'admin_login']]) {
  const change = (data) => who(`auth.php?action=password${as}`, data);
  assert.equal((await change({ current: 'wrong-one', password: 'brand-new-pass' })).field, 'current');
  assert.equal((await change({ current: 'longenough', password: 'short' })).field, 'password');
  assert.equal((await change({ current: 'longenough', password: 'brand-new-pass' })).status, 200);
  assert.equal((await guest(`auth.php?action=${login}`, { email, password: 'longenough' })).status, 401, 'the old password stops working');
  assert.equal((await visitor()(`auth.php?action=${login}`, { email, password: 'brand-new-pass' })).status, 200);
}
assert.equal((await guest('auth.php?action=password', { current: 'x', password: 'brand-new-pass' })).status, 401);
assert.equal((await customer('auth.php?action=password&as=admin', { current: 'brand-new-pass', password: 'brand-new-pass' })).status, 401);

// The first order can still go all the way
await deliver(first.id);

// Changing a password logs out every other device
const phone = visitor(), laptop = visitor();
const ana = { email: 'ana@example.com', password: 'brand-new-pass' };
for (const device of [phone, laptop]) assert.equal((await device('auth.php?action=login', ana)).status, 200);
assert.equal((await laptop('auth.php?action=password', { current: ana.password, password: 'changed-again' })).status, 200);
assert.equal((await laptop('auth.php')).customer.fname, 'Anna');
assert.equal((await phone('auth.php')).customer, null);

// The server only uses session ids it made itself
const planted = await fetch(base + 'auth.php', { headers: { cookie: 'pearlify=chosenbyanattacker123456' } });
assert.match(planted.headers.get('set-cookie') ?? '', /^pearlify=(?!chosen)/);

// A login never sends back the stored password
assert.ok(!JSON.stringify([await admin('auth.php'), await laptop('auth.php')]).includes('$2y$'));

// Guessing passwords stops after five tries, even when the sixth is right. Other accounts are not affected.
const boss = { email: 'boss@example.com', password: 'brand-new-pass' };
for (let n = 0; n < 5; n++) assert.equal((await guest('auth.php?action=admin_login', { ...boss, password: `guess-${n}` })).status, 401);
assert.equal((await guest('auth.php?action=admin_login', boss)).status, 429);
assert.equal((await visitor()('auth.php?action=login', { ...ana, password: 'changed-again' })).status, 200);

console.log('All API checks passed.');

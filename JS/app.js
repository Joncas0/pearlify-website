// Shared by every page: safe HTML, API calls, forms, the cart, and the header and footer.

const $ = (selector, root = document) => root.querySelector(selector);

// ---------- Safe HTML ----------
// html`<p>${name}</p>` escapes every value, so text typed by a customer can never run as code.
class Safe { constructor(text) { this.text = text; } toString() { return this.text; } }

function escapeValue(value) {
  if (value instanceof Safe) return value.text;
  if (Array.isArray(value)) return value.map(escapeValue).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

const html = (parts, ...values) => new Safe(parts.reduce((out, part, i) => out + escapeValue(values[i - 1]) + part));
const icon = (name) => html`<svg class="icon" aria-hidden="true"><use href="../media/icons.svg#${name}"></use></svg>`;
const checkedIf = (on) => on && new Safe('checked');

// ---------- Formatting ----------
const peso = (amount) => '₱' + Number(amount).toLocaleString('en-PH');
const dateTime = (iso) => new Date(iso).toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const plural = (n, word) => `${n.toLocaleString('en-PH')} ${word}${n === 1 ? '' : 's'}`;
const pearls = (on, total) => html`<span class="pearls" aria-hidden="true">${Array.from({ length: total }, (_, i) => html`<i class="pearl ${i < on && 'on'}"></i>`)}</span>`;
const itemOptions = (item) => [item.size, `${item.sugar} sweet`, ...item.addons].join(', ');
const PAYMENT = { cod: 'Cash on delivery', gcash: 'GCash on delivery' }; // neither one is paid yet when the order comes in

// ---------- API ----------
// Errors carry .status and .field so a form can point at the right input.
async function api(path, data) {
  const isForm = data instanceof FormData;
  let res, body;
  try {
    res = await fetch('../PHP/' + path, data && {
      method: 'POST',
      headers: { 'X-Requested-With': 'pearlify', ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
      body: isForm ? data : JSON.stringify(data),
    });
    body = await res.json();
  } catch {
    throw Object.assign(new Error('We cannot reach the shop right now. Check your connection and try again.'), { status: 0 });
  }
  if (!res.ok) throw Object.assign(new Error(body.error), { status: res.status, field: body.field });
  return body;
}

// ---------- Messages ----------
function showState(el, title, text, action) {
  el.innerHTML = html`<div class="state"><h2>${title}</h2><p>${text}</p>${action}</div>`;
}

function showLoadError(el, err) {
  showState(el, 'This did not load', err.message, html`<a class="btn" href="">Try again</a>`);
}

// ---------- Forms ----------
function showFieldError(input, message) {
  const field = input.closest('.field') ?? input.closest('fieldset');
  const id = `${input.name}-error`;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', id);
  field.insertAdjacentHTML('beforeend', html`<p class="field-error" id="${id}">${message}</p>`);
}

function showFormError(form, err) {
  const input = err.field && form.elements[err.field];
  const target = input instanceof RadioNodeList ? input[0] : input;
  if (target?.closest('.field, fieldset')) {
    showFieldError(target, err.message);
    target.focus();
  } else {
    $('[data-form-error]', form).innerHTML = html`<p class="notice" role="alert">${icon('alert')}<span>${err.message}</span></p>`;
  }
}

function clearFormErrors(form) {
  form.querySelectorAll('.field-error').forEach((el) => el.remove());
  form.querySelectorAll('[aria-invalid]').forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
  $('[data-form-error]', form).innerHTML = '';
}

// Shows Cloudflare's "not a robot" check in every form that has a place for it. Does nothing until the shop has a key.
async function addCaptcha(siteKey) {
  if (!siteKey) return;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  document.querySelectorAll('[data-captcha]').forEach((el) => turnstile.render(el, { sitekey: siteKey, theme: 'light', size: 'flexible' }));
}

// Checks every field at once, then runs action(values). Errors land next to the field they belong to.
function onSubmit(form, action) {
  form.noValidate = true;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearFormErrors(form);
    const wrong = [...form.elements].filter((el) => el.willValidate && !el.checkValidity());
    wrong.forEach((el) => showFieldError(el, el.dataset.error ?? el.validationMessage));
    if (wrong.length) return wrong[0].focus();
    const button = event.submitter ?? $('[type=submit]', form);
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (err) {
      showFormError(form, err);
      window.turnstile?.reset($('[data-captcha] > *', form)); // each captcha answer works once
    } finally {
      button.disabled = false;
      button.removeAttribute('aria-busy');
    }
  });
}

// ---------- Cart ----------
// The cart keeps only what was chosen. Prices always come from the menu, so a total can never go stale.
function readCart() {
  try {
    const items = JSON.parse(localStorage.getItem('cart'));
    return Array.isArray(items) ? items.filter((i) => i?.id && i.qty > 0) : [];
  } catch {
    return [];
  }
}

function writeCart(items) {
  localStorage.setItem('cart', JSON.stringify(items));
  localStorage.removeItem('orderKey'); // a changed cart is a new order
  updateCartCount(true);
}

function updateCartCount(changed) {
  const badge = $('#cart-count');
  if (!badge) return;
  const count = readCart().reduce((sum, item) => sum + item.qty, 0);
  badge.textContent = count;
  badge.hidden = count === 0;
  badge.parentElement.setAttribute('aria-label', `Cart, ${plural(count, 'drink')}`);
  if (changed) {
    badge.classList.remove('bump');
    void badge.offsetWidth; // restart the animation
    badge.classList.add('bump');
  }
}

const loadMenu = () => api('menu.php');

function unitPrice(menu, drink, { size, addons }) {
  return drink.price + menu.sizes[size] + addons.reduce((sum, name) => sum + (menu.addons.find((a) => a.name === name)?.price ?? 0), 0);
}

// Cart items joined with the menu. drink is undefined when it is no longer sold.
function cartLines(menu) {
  return readCart().map((item) => {
    const drink = menu.drinks.find((d) => d.id === item.id);
    const price = drink ? unitPrice(menu, drink, item) : 0;
    return { ...item, drink, price, total: price * item.qty };
  });
}

// ---------- Header and footer ----------
async function loadPart(name) {
  const slot = document.getElementById(name);
  if (!slot) return;
  slot.innerHTML = await (await fetch(`${name}.html`)).text();
  if (name !== 'header') return;
  const page = location.pathname.split('/').pop() || 'index.html';
  slot.querySelectorAll(`a[href="${page}"]:not(.brand)`).forEach((a) => a.setAttribute('aria-current', 'page'));
  const toggle = $('.nav-toggle', slot);
  toggle.addEventListener('click', () => {
    const open = $('.main-nav', slot).classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  // Links on the same page do not reload it, so close the menu by hand
  $('.main-nav', slot).addEventListener('click', () => {
    $('.main-nav', slot).classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  });
  updateCartCount();
}

loadPart('header');
loadPart('footer').then(() => {
  // The footer and images arrive late, so jump to #contact again once they are in place
  if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
});

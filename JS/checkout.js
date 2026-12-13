const form = $('#checkout');
const stateEl = $('#checkout-state');
let menu, customer, total;

// One key per checkout. It survives a refresh, so trying again after a lost connection never orders twice.
function orderKey() {
  if (!localStorage.getItem('orderKey')) {
    localStorage.setItem('orderKey', Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''));
  }
  return localStorage.getItem('orderKey');
}

function renderSummary() {
  const lines = cartLines(menu);
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const cost = menu.limits.freeDrinkPoints;
  const canRedeem = customer?.points >= cost;
  const redeem = canRedeem && form.elements.usePoints?.checked;
  const discount = redeem ? Math.min(...lines.map((l) => l.drink?.price ?? Infinity)) : 0;
  total = subtotal - discount;
  const gone = lines.find((l) => !l.drink);
  $('#place-order').disabled = Boolean(gone);
  $('#summary').innerHTML = html`
    <ul>${lines.map((l) => html`
      <li class="summary-item">
        <b>${l.qty} × ${l.drink?.name ?? `${l.name ?? 'A drink'} (not available)`}</b><span class="num">${peso(l.total)}</span>
        <small>${itemOptions(l)}</small>
      </li>`)}
    </ul>
    ${canRedeem && html`
      <label class="redeem">
        <input type="checkbox" name="usePoints" ${checkedIf(redeem)}>
        <span><b>Use ${cost} points for a free drink</b><small>You have ${customer.points}. Takes off the base price of your lowest-priced drink.</small></span>
      </label>`}
    ${gone && html`<p class="notice">${icon('alert')}<span>${gone.name ?? 'One of your drinks'} is no longer available. <a href="cart.html">Remove it from your cart</a> to continue.</span></p>`}
    <div class="totals">
      ${discount > 0 && html`<div><span>Subtotal</span><span class="num">${peso(subtotal)}</span></div><div><span>Free drink</span><span class="num">−${peso(discount)}</span></div>`}
      <div class="grand"><span>Total</span><span class="num">${peso(total)}</span></div>
    </div>`;
}

Promise.all([loadMenu(), api('auth.php')]).then(([m, session]) => {
  menu = m;
  customer = session.customer;
  if (!readCart().length) {
    showState(stateEl, 'Your cart is empty', 'Add a drink first, then come back here to order.', html`<a class="btn" href="menu.html">See the menu</a>`);
    return;
  }
  for (const key of ['name', 'contact', 'email', 'address']) form.elements[key].value = customer?.[key] ?? '';
  $('#login-hint').hidden = Boolean(customer);
  form.hidden = false;
  renderSummary();
}).catch((err) => showLoadError(stateEl, err));

$('#summary').addEventListener('change', () => {
  renderSummary();
  form.elements.usePoints.focus();
});

onSubmit(form, async (values) => {
  const items = readCart().map(({ id, size, sugar, addons, qty }) => ({ id, size, sugar, addons, qty }));
  try {
    const { id } = await api('orders.php', { ...values, key: orderKey(), usePoints: 'usePoints' in values, items, total });
    writeCart([]);
    localStorage.setItem('lastOrderId', id); // lets a guest find the order again later
    location.href = `order-status.html?orderId=${id}`;
  } catch (err) {
    // A price or a drink changed: show the new total before they try again
    if (err.status === 409) {
      menu = await loadMenu();
      renderSummary();
    }
    throw err;
  }
});

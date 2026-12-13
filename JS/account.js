const accountEl = $('#account');
const guestEl = $('#guest');
const STATUS = { order_received: 'Order received', preparing: 'Preparing', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };

function showForm(name) {
  for (const id of ['login', 'join']) {
    document.getElementById(id).hidden = id !== name;
    $(`[data-show="${id}"]`).setAttribute('aria-pressed', id === name);
  }
}

function showAccount(customer, orders) {
  const left = customer.freeDrinkPoints - customer.points;
  accountEl.hidden = false;
  accountEl.innerHTML = html`
    <h1>Hi, ${customer.fname}</h1>
    <div class="account-grid">
      <div>
        <section class="stamp-card" aria-label="Loyalty points">
          <p class="brand">Pearlify</p>
          ${pearls(customer.points, customer.freeDrinkPoints)}
          <p><b>${plural(customer.points, 'point')}</b></p>
          <p>${left > 0 ? `${left} more for a free drink. You earn 1 point for every ₱100 once an order is delivered.` : 'You can get a free drink. Choose it at checkout.'}</p>
        </section>
        <div class="account-actions">
          <details><summary>Edit my details</summary>
            <form id="details">
              <div class="two-up">
                <div class="field"><label for="my-fname">First name</label><input id="my-fname" name="fname" autocomplete="given-name" required maxlength="50" value="${customer.fname}" data-error="Enter your first name."></div>
                <div class="field"><label for="my-lname">Last name</label><input id="my-lname" name="lname" autocomplete="family-name" required maxlength="50" value="${customer.lname}" data-error="Enter your last name."></div>
              </div>
              <div class="field"><label for="my-contact">Mobile number</label><input id="my-contact" name="contact" type="tel" inputmode="numeric" autocomplete="tel-national" required pattern="09[0-9 \\-]{9,13}" value="${customer.contact}" data-error="Enter an 11-digit mobile number that starts with 09."></div>
              <div data-form-error></div>
              <button class="btn" type="submit">Save details</button>
            </form>
          </details>
          <details><summary>Change my password</summary>
            <form id="password">
              <input type="email" autocomplete="username" value="${customer.email}" hidden>
              <div class="field"><label for="current">Current password</label><input id="current" name="current" type="password" autocomplete="current-password" required data-error="Enter your current password."></div>
              <div class="field"><label for="new-password">New password</label><input id="new-password" name="password" type="password" autocomplete="new-password" required minlength="8" maxlength="72" data-error="Use at least 8 characters."></div>
              <div data-form-error></div>
              <button class="btn" type="submit">Change password</button>
            </form>
          </details>
          <p id="saved" role="status"></p>
          <button class="btn-text" type="button" id="logout">${icon('logout')}Log out</button>
        </div>
      </div>
      <section class="history">
        <h2>Your orders</h2>
        ${orders.length ? html`<ul>${orders.map((o) => html`
          <li><a href="order-status.html?orderId=${o.id}">
            <span class="drinks">${o.items.map((i) => `${i.quantity} × ${i.name}`).join(', ')}</span><span class="amount num">${peso(o.total)}</span>
            <small>${dateTime(o.timestamps.order_received)}</small><small>${STATUS[o.status]}</small>${icon('chevron')}
          </a></li>`)}</ul>` : html`<p>No orders yet. Your first one will show up here.</p><p style="margin-top: 20px"><a class="btn" href="menu.html">See the menu</a></p>`}
      </section>
    </div>`;
  onSubmit($('#details'), async (values) => {
    await api('auth.php?action=details', values);
    location.reload();
  });
  onSubmit($('#password'), async (values) => {
    await api('auth.php?action=password', values);
    $('#password').reset();
    $('#password').closest('details').open = false;
    $('#saved').textContent = 'Your password was changed.';
  });
  $('#logout').addEventListener('click', async () => {
    await api('auth.php?action=logout', {});
    localStorage.removeItem('lastOrderId'); // the next person on this device should not see the address
    location.reload();
  });
}

api('auth.php').then(async ({ customer, canReset, captcha }) => {
  if (customer) return showAccount(customer, (await api('orders.php?mine=1')).orders);
  showForm(location.hash === '#join' ? 'join' : 'login');
  guestEl.hidden = false;
  $('#forgot-link').hidden = !canReset;
  await addCaptcha(captcha).catch(() => {}); // without it the form still explains what is missing
}).catch((err) => { accountEl.hidden = false; showLoadError(accountEl, err); });

$('.switch').addEventListener('click', (event) => event.target.dataset.show && showForm(event.target.dataset.show));
addEventListener('hashchange', () => showForm(location.hash === '#join' ? 'join' : 'login'));

// Only ever goes back to checkout, so a crafted link cannot send people to another site
const done = () => (new URLSearchParams(location.search).get('next') === 'checkout.html' ? location.replace('checkout.html') : location.replace('account.html'));
onSubmit($('#login'), async (values) => { await api('auth.php?action=login', values); done(); });
onSubmit($('#join'), async (values) => { await api('auth.php?action=register', values); done(); });

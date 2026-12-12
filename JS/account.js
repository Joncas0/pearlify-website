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
  const left = 10 - customer.points;
  accountEl.hidden = false;
  accountEl.innerHTML = html`
    <h1>Hi, ${customer.fname}</h1>
    <div class="account-grid">
      <div>
        <section class="stamp-card" aria-label="Loyalty points">
          <p class="brand">Pearlify</p>
          ${pearls(customer.points, 10)}
          <p><b>${plural(customer.points, 'point')}</b></p>
          <p>${left > 0 ? `${left} more for a free drink. You earn 1 point for every ₱100 once an order is delivered.` : 'You can get a free drink. Choose it at checkout.'}</p>
        </section>
        <p class="account-actions"><button class="btn-text" type="button" id="logout">${icon('logout')}Log out</button></p>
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
  $('#logout').addEventListener('click', async () => {
    await api('auth.php?action=logout', {});
    location.reload();
  });
}

api('auth.php').then(async ({ customer }) => {
  if (customer) return showAccount(customer, (await api('orders.php?mine=1')).orders);
  showForm(location.hash === '#join' ? 'join' : 'login');
  guestEl.hidden = false;
}).catch((err) => { accountEl.hidden = false; showLoadError(accountEl, err); });

$('.switch').addEventListener('click', (event) => event.target.dataset.show && showForm(event.target.dataset.show));
addEventListener('hashchange', () => showForm(location.hash === '#join' ? 'join' : 'login'));

// Only ever goes back to checkout, so a crafted link cannot send people to another site
const done = () => (new URLSearchParams(location.search).get('next') === 'checkout.html' ? location.replace('checkout.html') : location.replace('account.html'));
onSubmit($('#login'), async (values) => { await api('auth.php?action=login', values); done(); });
onSubmit($('#join'), async (values) => { await api('auth.php?action=register', values); done(); });

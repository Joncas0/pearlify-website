const listEl = $('#orders');
const tabsEl = $('#tabs');
const period = $('#period');
const dialog = $('#cancel-dialog');
const cancelForm = $('form', dialog);

const NEXT = { order_received: 'Start preparing', preparing: 'Send out', out_for_delivery: 'Mark as delivered' };
const EMPTY = {
  order_received: 'No new orders. This list checks for new ones by itself.',
  preparing: 'Nothing is being prepared.',
  out_for_delivery: 'No orders are on the road.',
  delivered: 'No delivered orders in this period.',
  cancelled: 'No cancelled orders in this period.',
};

let orders = [];
let shown = '';
let tab = 'order_received';

function timeAgo(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} hr ago`;
  return dateTime(iso);
}

const orderCard = (o) => html`
  <article class="card order" data-id="${o.id}">
    <header class="order-head"><h2>${o.id}</h2>${badge(o.status)}<span class="muted">${timeAgo(o.timestamps.order_received)}</span></header>
    <div class="who">
      <p><b>${o.customer.name}</b></p>
      <p><a href="tel:${o.customer.phone}">${o.customer.phone}</a></p>
      <p>${o.customer.address}</p>
      <p class="muted">${o.customer.email}</p>
      ${o.notes && html`<p class="note">${o.notes}</p>`}
      ${o.cancelNotes && html`<p class="note">Staff note: ${o.cancelNotes}</p>`}
    </div>
    <ul class="order-items">
      ${o.items.map((i) => html`<li><span>${i.quantity} × ${i.name}</span><span class="num">${peso(i.price * i.quantity)}</span><small>${itemOptions(i)}</small></li>`)}
      ${o.discount > 0 && html`<li><span>Free drink, paid with points</span><span class="num">−${peso(o.discount)}</span></li>`}
      <li class="sum"><span>${PAYMENT[o.payment]}</span><span class="num">${peso(o.total)}</span></li>
    </ul>
    ${NEXT[o.status] && html`
      <div class="order-actions">
        <button class="btn" type="button" data-advance>${NEXT[o.status]}</button>
        <button class="btn btn-quiet" type="button" data-cancel>Cancel order</button>
      </div>`}
    <details><summary>Timeline</summary>
      <div class="timeline">${Object.entries(o.timestamps).filter(([, at]) => at).map(([key, at]) => html`<p><b>${key === 'order_received' ? 'Placed' : STATUS[key]}</b>${dateTime(at)}</p>`)}</div>
    </details>
  </article>`;

function render() {
  const count = (status) => orders.filter((o) => o.status === status).length;
  tabsEl.innerHTML = html`${Object.keys(STATUS).map((status) => html`
    <button type="button" data-tab="${status}" aria-pressed="${status === tab}">${STATUS[status]}<span class="count ${status === 'order_received' && count(status) > 0 && 'hot'}">${count(status)}</span></button>`)}`;
  $('#period-field').hidden = tab in NEXT; // unfinished orders are always all shown, so a period would only confuse
  const visible = orders.filter((o) => o.status === tab);
  if (tab === 'order_received' || tab === 'preparing') visible.reverse(); // oldest first, so nobody waits longest
  listEl.innerHTML = visible.length ? html`${visible.map(orderCard)}` : html`<div class="card empty">${EMPTY[tab]}</div>`;
  const fresh = count('order_received');
  document.title = `${fresh ? `(${fresh}) ` : ''}Orders | Pearlify admin`;
}

async function load() {
  const next = (await admin(`orders&open=1&period=${period.value}`)).orders;
  const latest = JSON.stringify(next);
  if (latest === shown) return; // nothing changed, so leave open timelines alone
  const fresh = shown && next.filter((o) => o.status === 'order_received' && !orders.some((old) => old.id === o.id)).length;
  shown = latest;
  orders = next;
  render();
  if (fresh) notify(plural(fresh, 'new order'));
}

const loadOrExplain = () => load().catch((err) => showLoadError(listEl, err));

tabsEl.addEventListener('click', (event) => {
  const button = event.target.closest('[data-tab]');
  if (!button) return;
  tab = button.dataset.tab;
  render();
  $(`[data-tab="${tab}"]`).focus({ focusVisible: button.matches(':focus-visible') });
});

listEl.addEventListener('click', async (event) => {
  const order = orders.find((o) => o.id === event.target.closest('[data-id]')?.dataset.id);
  if (event.target.matches('[data-cancel]')) {
    cancelForm.reset();
    clearFormErrors(cancelForm);
    dialog.dataset.id = order.id;
    $('#cancel-title').textContent = `Cancel ${order.id} for ${order.customer.name}?`;
    dialog.showModal();
  }
  if (event.target.matches('[data-advance]')) {
    // The last step gives out loyalty points and cannot be undone
    if (order.status === 'out_for_delivery' && !confirm(`Mark ${order.id} as delivered? This cannot be undone.`)) return;
    event.target.disabled = true;
    try {
      const { status } = await admin('advance', { id: order.id, from: order.status });
      notify(`${order.id} is now: ${STATUS[status].toLowerCase()}`);
    } catch (err) {
      notify(err.message);
      event.target.disabled = false;
    }
    await loadOrExplain();
  }
});

onSubmit(cancelForm, async (values) => {
  await admin('cancel', { id: dialog.dataset.id, ...values });
  dialog.close();
  notify(`${dialog.dataset.id} was cancelled`);
  await loadOrExplain();
});

period.addEventListener('change', loadOrExplain);
loadOrExplain();
setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 15000); // a missed check is fine, the next one catches up

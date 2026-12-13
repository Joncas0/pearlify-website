const page = $('#main');
const asked = new URLSearchParams(location.search).get('orderId')?.trim().toUpperCase();
const orderId = asked ?? localStorage.getItem('lastOrderId'); // an empty ?orderId= opens the search

const STAGES = {
  order_received: ['Order received', 'We have your order', 'The shop will start on it soon.'],
  preparing: ['Preparing', 'Your drinks are being made', 'They leave the shop as soon as they are sealed.'],
  out_for_delivery: ['Out for delivery', 'Your order is on the way', 'Keep your phone close so the rider can reach you.'],
  delivered: ['Delivered', 'Delivered. Enjoy your milk tea', 'Thank you for ordering from Pearlify.'],
};
const CANCELLED = {
  invalid_info: 'The shop could not confirm your delivery details.',
  out_of_stock: 'Something in your order ran out.',
  delivery_area: 'Your address is outside the delivery area.',
  payment_issue: 'There was a problem with the payment.',
  prank_order: 'The shop could not verify this order.',
};

function tracker(order) {
  const keys = Object.keys(STAGES);
  const current = keys.indexOf(order.status);
  return html`<ol class="tracker">${keys.map((key, i) => html`
    <li class="${i === current ? 'now' : i > current && 'todo'}" ${i === current && new Safe('aria-current="step"')}>
      <i class="pearl ${i <= current && 'on'}"></i>
      <h2>${STAGES[key][0]}</h2>
      ${order.timestamps[key] && html`<time datetime="${order.timestamps[key]}">${dateTime(order.timestamps[key])}</time>`}
    </li>`)}</ol>`;
}

const star = (on) => html`<svg class="icon ${on && 'on'}" aria-hidden="true"><use href="../media/icons.svg#star"></use></svg>`;

function review(order) {
  if (order.review) {
    return html`<section class="card review"><h2>Your review</h2>
      <p class="stars given" role="img" aria-label="${order.review.rating} out of 5 stars">${[1, 2, 3, 4, 5].map((n) => star(n <= order.review.rating))}</p>
      <p>${order.review.comment}</p></section>`;
  }
  return html`<form class="card review" id="review">
    <h2>How was it?</h2>
    <fieldset class="stars"><legend class="visually-hidden">Rating</legend>
      ${[1, 2, 3, 4, 5].map((n) => html`<label><input type="radio" name="rating" value="${n}" required data-error="Choose a rating from 1 to 5."><span class="visually-hidden">${plural(n, 'star')}</span>${star()}</label>`)}
    </fieldset>
    <div class="field"><label for="comment">Comment (optional)</label><textarea id="comment" name="comment" maxlength="500"></textarea></div>
    <div data-form-error></div>
    <button class="btn" type="submit">Send review</button>
  </form>`;
}

function render(order) {
  const cancelled = order.status === 'cancelled';
  const [, title, lead] = cancelled ? [null, 'This order was cancelled', CANCELLED[order.cancelReason]] : STAGES[order.status];
  page.innerHTML = html`
    <h1>${title}</h1>
    <p class="status-lead">${lead}</p>
    <p class="status-meta"><span>Order <b>${order.id}</b></span><span>Placed ${dateTime(order.timestamps.order_received)}</span><a href="order-status.html?orderId=">Track a different order</a></p>
    ${order.status === 'delivered' && review(order)}
    <div class="status-layout">
      <section aria-label="Progress">
        ${cancelled ? html`<p class="notice">${icon('alert')}<span>Cancelled ${dateTime(order.timestamps.cancelled)}. Nothing will be delivered for this order.</span></p>
          <p style="margin-top: 24px"><a class="btn" href="menu.html">Order again</a></p>` : tracker(order)}
      </section>
      <section class="card">
        <h2>Order summary</h2>
        <ul class="order-lines">${order.items.map((i) => html`
          <li><b>${i.quantity} × ${i.name}</b><span class="num">${peso(i.price * i.quantity)}</span><small>${itemOptions(i)}</small></li>`)}</ul>
        ${order.discount > 0 && html`<p class="order-discount"><span>Free drink</span><span class="num">−${peso(order.discount)}</span></p>`}
        <p class="order-total"><span>Total</span><span class="num">${peso(order.total)}</span></p>
        <div class="deliver-to">
          <h3>Delivering to</h3>
          <p>${order.customer.name}, ${order.customer.phone}</p>
          <p>${order.customer.address}</p>
          <p class="muted">${PAYMENT[order.payment]}</p>
        </div>
      </section>
    </div>`;
  const form = $('#review');
  if (form) onSubmit(form, async ({ rating, comment }) => {
    await api('reviews.php', { code: order.id, rating: Number(rating), comment });
    await load();
  });
}

function renderLookup(message) {
  page.innerHTML = html`
    <h1>Track an order</h1>
    <p class="status-lead">Enter the order number you got after checkout.</p>
    <form class="lookup" style="margin-top: 28px">
      <div class="field"><label for="orderId">Order number</label>
        <input id="orderId" name="orderId" placeholder="ORD-0A1B2C3D4E" autocapitalize="characters" autocomplete="off" required value="${message && orderId}"></div>
      ${message && html`<p class="notice" role="alert">${icon('alert')}<span>${message}</span></p>`}
      <button class="btn" type="submit" style="margin-top: 16px">Track order</button>
    </form>`;
}

let shown = '';
async function load() {
  const { order } = await api(`orders.php?code=${encodeURIComponent(orderId)}`);
  const latest = JSON.stringify(order);
  if (latest === shown) return; // nothing new, so a half-written review is left alone
  const before = $('.tracker .now')?.offsetTop;
  shown = latest;
  render(order);
  const now = $('.tracker .now');
  if (before === undefined || !now || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $('.pearl', now).animate([{ transform: `translateY(${before - now.offsetTop}px)` }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
}

if (!orderId) {
  renderLookup();
} else {
  load().then(() => {
    // Checks for news every 15 seconds while the tab is open and the order is still moving
    setInterval(() => {
      const finished = /"status":"(delivered|cancelled)"/.test(shown);
      if (!document.hidden && !finished) load().catch(() => {}); // a missed check is fine, the next one catches up
    }, 15000);
  }).catch((err) => (err.status === 404 ? renderLookup(err.message) : showLoadError(page, err)));
}

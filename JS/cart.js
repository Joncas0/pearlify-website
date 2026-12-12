const cartEl = $('#cart');

const cartItem = (line, index, limits, full) => html`
  <li class="cart-item ${!line.drink && 'sold-out'}" data-index="${index}">
    ${line.drink ? html`<img src="../${line.drink.image}" alt="">` : html`<span></span>`}
    <div>
      <h2>${line.drink ? html`<a href="product.html?id=${line.id}">${line.drink.name}</a>` : line.name ?? 'This drink'}</h2>
      <p class="options">${line.drink ? itemOptions(line) : 'No longer available. Remove it to continue.'}</p>
    </div>
    <p class="line-total num">${line.drink && peso(line.total)}</p>
    <div class="controls">
      ${line.drink ? html`
        <div class="stepper">
          <button type="button" data-step="-1" aria-label="One less" ${line.qty <= 1 && new Safe('disabled')}>${icon('minus')}</button>
          <output aria-label="Quantity">${line.qty}</output>
          <button type="button" data-step="1" aria-label="One more" ${(line.qty >= limits.perItem || full) && new Safe('disabled')}>${icon('plus')}</button>
        </div>` : html`<span></span>`}
      <button class="btn-text" type="button" data-remove>${icon('trash')}Remove</button>
    </div>
  </li>`;

function render(menu) {
  const lines = cartLines(menu);
  if (!lines.length) {
    showState(cartEl, 'Your cart is empty', 'Pick a drink and choose its size, sweetness and add-ons.', html`<a class="btn" href="menu.html">See the menu</a>`);
    return;
  }
  const { limits } = menu;
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const total = lines.reduce((sum, l) => sum + l.total, 0);
  const problem = lines.some((l) => !l.drink) ? 'Remove the drink that is no longer available.'
    : count > limits.perOrder ? `One order can have up to ${limits.perOrder} drinks. Remove ${count - limits.perOrder} to continue.` : '';
  cartEl.innerHTML = html`
    <section class="card" aria-label="Drinks in your cart">
      <ul class="cart-list">${lines.map((line, i) => cartItem(line, i, limits, count >= limits.perOrder))}</ul>
    </section>
    <section class="card summary" aria-label="Total">
      <div class="totals">
        <div class="grand"><span>Total for ${plural(count, 'drink')}</span><span class="num">${peso(total)}</span></div>
      </div>
      ${problem ? html`<p class="notice" role="alert">${icon('alert')}<span>${problem}</span></p>` : html`<a class="btn btn-block" href="checkout.html">Check out</a>`}
      <a class="btn-text" href="menu.html">Add more drinks</a>
    </section>`;
}

loadMenu().then((menu) => {
  render(menu);
  cartEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-step], [data-remove]');
    if (!button) return;
    const index = Number(button.closest('[data-index]').dataset.index);
    const items = readCart();
    if ('remove' in button.dataset) items.splice(index, 1);
    else items[index].qty += Number(button.dataset.step);
    writeCart(items);
    render(menu);
    // Redrawing drops keyboard focus, so put it back on the same control
    const row = $(`[data-index="${index}"]`, cartEl);
    const again = row && ('remove' in button.dataset ? $('[data-remove]', row) : $(`[data-step="${button.dataset.step}"]:not(:disabled)`, row) ?? $('[data-step]:not(:disabled)', row));
    again?.focus({ focusVisible: button.matches(':focus-visible') });
  });
  addEventListener('storage', () => render(menu)); // changed in another tab
}).catch((err) => showLoadError(cartEl, err));

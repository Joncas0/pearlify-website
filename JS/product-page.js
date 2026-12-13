const page = $('#main');
const SWEET_WORDS = ['No sugar', 'A little', 'Half', 'Normal', 'Full'];

const choice = (type, name, value, note, checked) => html`
  <label class="choice">
    <input type="${type}" name="${name}" value="${value}" ${checkedIf(checked)}>
    <span class="choice-face"><b>${value}</b>${note}</span>
  </label>`;

loadMenu().then((menu) => {
  const drink = menu.drinks.find((d) => d.id === new URLSearchParams(location.search).get('id'));
  if (!drink) {
    showState(page, 'We do not have that drink', 'It may be sold out or no longer on the menu.', html`<a class="btn" href="menu.html">See the menu</a>`);
    return;
  }
  document.title = `${drink.name} | Pearlify`;
  page.innerHTML = html`
    <div class="product-layout">
      <div class="product-stage">
        <div class="cup"><img src="../${drink.image}" alt="${drink.name}"></div>
        <div class="counter"></div>
      </div>
      <form>
        <h1>${drink.name}</h1>
        <p class="base-price">${peso(drink.price)}</p>

        <fieldset class="option">
          <legend>Size</legend>
          <div class="choices">
            ${Object.entries(menu.sizes).map(([size, extra], i) => choice('radio', 'size', size, html`<small>${extra ? `+${peso(extra)}` : 'No extra charge'}</small>`, i === 0))}
          </div>
        </fieldset>

        <fieldset class="option">
          <legend>Sweetness</legend>
          <div class="choices five">
            ${menu.sweetness.map((level, i) => choice('radio', 'sugar', level, html`${pearls(i, 4)}<small>${SWEET_WORDS[i]}</small>`, level === '100%'))}
          </div>
        </fieldset>

        <fieldset class="option">
          <legend>Add-ons <small>optional, up to ${menu.limits.addons}</small></legend>
          <div class="choices">
            ${menu.addons.map((a) => choice('checkbox', 'addons', a.name, html`<small>+${peso(a.price)}</small>`))}
          </div>
        </fieldset>

        <div class="buy">
          <p class="buy-status" id="status" role="status"></p>
          <div class="stepper">
            <button type="button" data-step="-1" aria-label="One less">${icon('minus')}</button>
            <output aria-label="Quantity">1</output>
            <button type="button" data-step="1" aria-label="One more">${icon('plus')}</button>
          </div>
          <button class="btn" type="submit"><span>Add to cart</span><span id="price" class="num"></span></button>
        </div>
      </form>
    </div>`;

  const form = $('form', page);
  let qty = 1;

  const chosen = () => {
    const data = new FormData(form);
    return { id: drink.id, name: drink.name, size: data.get('size'), sugar: data.get('sugar'), addons: data.getAll('addons') };
  };

  function refresh() {
    const item = chosen();
    const full = item.addons.length >= menu.limits.addons;
    form.querySelectorAll('[name=addons]').forEach((box) => { box.disabled = full && !box.checked; });
    $('output', form).textContent = qty;
    $('[data-step="-1"]', form).disabled = qty <= 1;
    $('[data-step="1"]', form).disabled = qty >= menu.limits.perItem;
    $('#price').textContent = peso(unitPrice(menu, drink, item) * qty);
  }

  form.addEventListener('change', refresh);
  form.addEventListener('click', (event) => {
    const step = event.target.closest('[data-step]');
    if (!step) return;
    qty += Number(step.dataset.step);
    refresh();
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const item = chosen();
    const cart = readCart();
    const same = cart.find((i) => i.id === item.id && i.size === item.size && i.sugar === item.sugar && String(i.addons) === String(item.addons));
    const before = same?.qty ?? 0;
    const after = Math.min(before + qty, menu.limits.perItem);
    if (same) same.qty = after;
    else cart.push({ ...item, qty: after });
    writeCart(cart);
    const added = after - before;
    $('#status').innerHTML = html`
      ${added < qty ? `You can order up to ${menu.limits.perItem} of the same drink.` : `${plural(added, 'drink')} added.`}
      <a class="btn-text" href="cart.html">View cart</a>`;
    qty = 1;
    refresh();
  });

  refresh();
}).catch((err) => showLoadError(page, err));

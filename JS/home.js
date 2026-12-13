// Everything about the drinks comes from the menu, so a hidden, renamed or repriced drink is never shown wrong here.
loadMenu().then(({ drinks, best, sizes, sweetness, addons, limits }) => {
  const series = { classic: 'Classic series', premium: 'Premium series', oreo: 'Oreo series', fruity: 'Fruity series' };

  const shown = drinks.find((d) => d.id === 'brown-sugar-milk-tea'); // the drink in the hero photo
  if (shown) {
    $('#hero-drink').innerHTML = html`<b>${shown.name}</b> ${peso(shown.price)}`;
    $('#hero-drink').hidden = false;
  }

  $('#best').innerHTML = html`${best.map((id) => drinks.find((d) => d.id === id)).map((d) => html`
    <a href="product.html?id=${d.id}"><b>${d.name}</b><span>${series[d.category]}</span><strong class="num">${peso(d.price)}</strong>${icon('plus')}</a>`)}`;

  document.querySelectorAll('[data-series]').forEach((el) => {
    const prices = drinks.filter((d) => d.category === el.dataset.series).map((d) => d.price);
    if (prices.length) el.textContent = `${plural(prices.length, 'drink')} from ${peso(Math.min(...prices))}`;
  });

  $('#choices').innerHTML = html`
    <div><dt>Sweetness</dt><dd class="levels">${sweetness.map((level) => html`<span>${level}</span>`)}</dd></div>
    <div><dt>Size</dt><dd>${Object.entries(sizes).map(([name, more]) => html`<span>${name}${more > 0 && html` <b class="num">+${peso(more)}</b>`}</span>`)}</dd></div>
    <div><dt>Add-ons, up to ${limits.addons}</dt><dd>${addons.map((a) => html`<span>${a.name} <b class="num">+${peso(a.price)}</b></span>`)}</dd></div>`;
}).catch(() => { $('#best').hidden = $('#choices').hidden = true; }); // the links to the menu are still there

// A logged-in customer sees their own points instead of the sign-up buttons.
api('auth.php').then(({ customer }) => {
  if (!customer) return;
  const left = customer.freeDrinkPoints - customer.points;
  document.querySelectorAll('.ten .pearl').forEach((pearl, i) => pearl.classList.toggle('on', i < customer.points));
  $('#loyalty-action').innerHTML = html`
    <p><b>${plural(customer.points, 'point')}</b>${left > 0 ? `, ${left} more for a free drink` : ', enough for a free drink at checkout'}</p>
    <a class="btn btn-quiet" href="account.html">See my account</a>`;
}).catch(() => {}); // the page is complete without it

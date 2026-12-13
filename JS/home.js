// Best sellers come from real orders, so a hidden or renamed drink is never shown here.
loadMenu().then(({ drinks, best }) => {
  $('#best').innerHTML = html`${best.map((id) => drinks.find((d) => d.id === id)).map((d) => html`
    <a class="shelf-item" href="product.html?id=${d.id}">
      <img src="../${d.image}" alt="">
      <span class="shelf-label"><b>${d.name}</b></span>
    </a>`)}`;
}).catch(() => { $('#best').hidden = true; }); // the link to the full menu is still there

// A logged-in customer sees their points instead of the sign-up buttons.
api('auth.php').then(({ customer }) => {
  if (!customer) return;
  const left = customer.freeDrinkPoints - customer.points;
  $('#loyalty-action').innerHTML = html`
    ${pearls(customer.points, customer.freeDrinkPoints)}
    <p><b>${plural(customer.points, 'point')}</b>${left > 0 ? `, ${left} more for a free drink` : ', enough for a free drink at checkout'}</p>
    <a class="btn btn-quiet" href="account.html">See my account</a>`;
}).catch(() => {}); // the page is complete without it

// A logged-in customer sees their points instead of the sign-up buttons.
api('auth.php').then(({ customer }) => {
  if (!customer) return;
  $('#loyalty-action').innerHTML = html`
    ${pearls(customer.points, 10)}
    <p><b>${plural(customer.points, 'point')}</b>${customer.points >= 10 ? ', enough for a free drink at checkout' : `, ${10 - customer.points} more for a free drink`}</p>
    <a class="btn btn-quiet" href="account.html">See my account</a>`;
}).catch(() => {}); // the page is complete without it

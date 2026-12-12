const el = $('#users');

admin('users').then(({ users }) => {
  if (!users.length) {
    el.innerHTML = html`<div class="card empty">No customer accounts yet. Guests who order without signing up are listed on their orders instead.</div>`;
    return;
  }
  el.innerHTML = html`
    <div class="card table-wrap"><table>
      <thead><tr><th>Customer</th><th>Mobile</th><th class="right">Orders</th><th class="right">Spent</th><th class="right">Points</th><th>Joined</th></tr></thead>
      <tbody>${users.map((u) => html`
        <tr>
          <td>${u.name}<span class="sub">${u.email}</span></td>
          <td>${u.contact}</td>
          <td class="right">${u.orders}</td>
          <td class="right">${peso(u.spent)}</td>
          <td class="right">${u.points}</td>
          <td>${new Date(u.joined).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
        </tr>`)}</tbody>
    </table></div>`;
}).catch((err) => showLoadError(el, err));

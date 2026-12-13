const listEl = $('#admins');
const dialog = $('#admin-dialog');
const form = $('form', dialog);

async function load() {
  const { admins } = await admin('admins');
  listEl.innerHTML = html`
    <div class="card table-wrap"><table>
      <thead><tr><th>Name</th><th class="extra">Added</th><th><span class="visually-hidden">Remove</span></th></tr></thead>
      <tbody>${admins.map((a) => html`
        <tr>
          <td class="name">${a.name}${a.me && ' (you)'}<span class="sub">${a.email}</span></td>
          <td class="extra">${new Date(a.added).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
          <td><div class="row-actions">${!a.me && html`<button class="btn-text" type="button" data-remove="${a.id}" data-name="${a.name}">${icon('trash')}Remove<span class="visually-hidden"> ${a.name}</span></button>`}</div></td>
        </tr>`)}</tbody>
    </table></div>`;
}

const loadOrExplain = () => load().catch((err) => showLoadError(listEl, err));

$('#add').addEventListener('click', () => {
  form.reset();
  clearFormErrors(form);
  dialog.showModal();
});

onSubmit(form, async (values) => {
  await admin('admin_add', values);
  dialog.close();
  notify(`${values.name} can now log in`);
  await loadOrExplain();
});

const passwordDialog = $('#password-dialog');
const passwordForm = $('form', passwordDialog);
$('#change-password').addEventListener('click', () => {
  passwordForm.reset();
  clearFormErrors(passwordForm);
  passwordDialog.showModal();
});
onSubmit(passwordForm, async (values) => {
  await api('auth.php?action=password&as=admin', values);
  passwordDialog.close();
  notify('Your password was changed');
});

listEl.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-remove]');
  if (!button || !confirm(`Remove ${button.dataset.name} as an admin? They lose access right away.`)) return;
  try {
    await admin('admin_remove', { id: Number(button.dataset.remove) });
    notify(`${button.dataset.name} was removed`);
  } catch (err) {
    notify(err.message);
  }
  await loadOrExplain();
});

loadOrExplain();

const listEl = $('#drinks');
const dialog = $('#drink-dialog');
const form = $('form', dialog);
let drinks = [];

async function load() {
  drinks = (await admin('drinks')).drinks;
  listEl.innerHTML = html`
    <div class="card table-wrap"><table>
      <thead><tr><th colspan="2">Drink</th><th class="extra">Series</th><th class="right">Price</th><th class="wrap-head">On the menu</th><th><span class="visually-hidden">Edit</span></th></tr></thead>
      <tbody>${drinks.map((d) => html`
        <tr data-id="${d.id}" class="${!d.available && 'off'}">
          <td class="photo"><img src="../${d.image}" alt="" loading="lazy"></td>
          <td class="name">${d.name}</td>
          <td class="extra">${SERIES[d.category]}</td>
          <td class="right">${peso(d.price)}</td>
          <td><label class="switch-field"><input type="checkbox" data-toggle ${checkedIf(d.available)}><span class="visually-hidden">${d.name} is on the menu</span></label></td>
          <td><div class="row-actions"><button class="btn-text" type="button" data-edit>${icon('edit')}<span class="word" aria-hidden="true">Edit</span><span class="visually-hidden">Edit ${d.name}</span></button></div></td>
        </tr>`)}</tbody>
    </table></div>`;
}

const toForm = (drink) => {
  const data = new FormData();
  for (const key of ['id', 'name', 'category', 'price']) data.set(key, drink[key]);
  data.set('available', drink.available ? '1' : '0');
  return data;
};

function openDialog(drink) {
  form.reset();
  clearFormErrors(form);
  const f = form.elements;
  $('#drink-title').textContent = drink ? `Edit ${drink.name}` : 'Add a drink';
  for (const key of ['id', 'name', 'category', 'price']) f[key].value = drink?.[key] ?? (key === 'category' ? 'classic' : '');
  f.available.checked = drink ? Boolean(drink.available) : true;
  f.image.required = !drink;
  $('#image-hint').textContent = drink ? 'Leave this empty to keep the photo it has now.' : 'PNG, JPG or WebP under 2 MB. A cutout with no background looks best.';
  dialog.showModal();
}

$('#add').addEventListener('click', () => openDialog());

listEl.addEventListener('click', (event) => {
  if (event.target.closest('[data-edit]')) openDialog(drinks.find((d) => d.id === Number(event.target.closest('tr').dataset.id)));
});

listEl.addEventListener('change', async (event) => {
  const box = event.target;
  const drink = drinks.find((d) => d.id === Number(box.closest('tr').dataset.id));
  box.disabled = true;
  try {
    await admin('drink', toForm({ ...drink, available: box.checked }));
    drink.available = box.checked;
    box.closest('tr').classList.toggle('off', !box.checked);
    notify(`${drink.name} is ${box.checked ? 'on' : 'off'} the menu`);
  } catch (err) {
    box.checked = !box.checked;
    notify(err.message);
  } finally {
    box.disabled = false;
  }
});

onSubmit(form, async () => {
  await admin('drink', new FormData(form));
  dialog.close();
  notify(`${form.elements.name.value} was saved`);
  await load();
});

load().catch((err) => showLoadError(listEl, err));

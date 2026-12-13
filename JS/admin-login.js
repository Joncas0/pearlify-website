const form = $('#sign-in');
let setup = false;

api('auth.php').then(async ({ admin, needsAdmin, canReset, captcha }) => {
  if (admin) return location.replace('admin-dashboard.html');
  setup = needsAdmin;
  if (setup) { // a new database has no admin yet, so the first visit creates one
    $('#title').textContent = 'Create the first admin';
    $('#intro').hidden = false;
    $('#name-field').hidden = false;
    form.elements.name.disabled = false;
    form.elements.password.minLength = 8;
    form.elements.password.autocomplete = 'new-password';
    $('[type=submit]', form).textContent = 'Create admin account';
  }
  form.hidden = false;
  $('#forgot-link').hidden = setup || !canReset;
  if (!setup) await addCaptcha(captcha).catch(() => {}); // without it the form still explains what is missing
}).catch((err) => showLoadError($('#load-error'), err));

onSubmit(form, async (values) => {
  await api(`auth.php?action=${setup ? 'admin_setup' : 'admin_login'}`, values);
  location.replace('admin-dashboard.html');
});

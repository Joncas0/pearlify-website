const box = $('#forgot');
const isAdmin = new URLSearchParams(location.search).get('as') === 'admin';

api('auth.php').then(({ captcha }) => addCaptcha(captcha)).catch(() => {}); // sending the form explains any problem

onSubmit($('form', box), async (values) => {
  await api(`auth.php?action=forgot${isAdmin ? '&as=admin' : ''}`, values);
  // The same words whether or not the account exists, so this page never reveals who has one
  box.innerHTML = html`
    <h1>Check your email</h1>
    <p class="lead">If ${values.email} has an account, a link is on its way. It works for 30 minutes. Look in the spam folder if it does not arrive.</p>
    <a class="btn" href="${isAdmin ? 'admin-login.html' : 'account.html'}">Back to log in</a>`;
});

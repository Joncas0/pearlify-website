const box = $('#reset');
const token = location.hash.slice(1);
history.replaceState(null, '', location.pathname); // keeps the link's secret out of the address bar and the history

const askAgain = html`<a class="btn" href="forgot-password.html">Ask for a new link</a>`;

if (!token) showState(box, 'This link is not complete', 'Open the link from the email again, or ask for a new one.', askAgain);
else {
  onSubmit($('form', box), async (values) => {
    try {
      const { admin } = await api('auth.php?action=reset', { ...values, token });
      showState(box, 'Your password was changed', 'Log in with the new one.', html`<a class="btn" href="${admin ? 'admin-login.html' : 'account.html'}">Log in</a>`);
    } catch (err) {
      if (err.status !== 410) throw err;
      showState(box, 'This link no longer works', err.message, askAgain);
    }
  });
}

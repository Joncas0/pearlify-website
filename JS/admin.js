// Shared by the admin pages. Loaded after app.js.

const STATUS = { order_received: 'New', preparing: 'Preparing', out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled' };
const SERIES = { classic: 'Classic', premium: 'Premium', oreo: 'Oreo', fruity: 'Fruity' };

// The server checks the login on every request. This only sends people to the right page.
async function admin(action, data) {
  try {
    return await api(`admin.php?action=${action}`, data);
  } catch (err) {
    if (err.status === 401) location.replace('admin-login.html');
    throw err;
  }
}

const badge = (status) => html`<span class="badge ${status}">${STATUS[status]}</span>`;
const ratingStars = (n) => html`<span class="rating" role="img" aria-label="${n} out of 5 stars">${[1, 2, 3, 4, 5].map((i) => html`<svg class="icon ${i <= Math.round(n) && 'on'}" aria-hidden="true"><use href="../media/icons.svg#star"></use></svg>`)}</span>`;

const toast = document.createElement('div');
toast.id = 'toast';
toast.setAttribute('role', 'status');
document.body.append(toast);
let toastTimer;
function notify(message) {
  (document.querySelector('dialog[open]') ?? document.body).append(toast); // stay above an open dialog
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 4000);
}

document.addEventListener('click', (event) => {
  if (event.target.closest('[data-close]')) event.target.closest('dialog').close();
});

fetch('admin-sidebar.html').then((res) => res.text()).then((text) => {
  $('#sidebar').innerHTML = text;
  const here = $(`.side-nav a[href="${location.pathname.split('/').pop()}"]`);
  here?.setAttribute('aria-current', 'page');
  here?.scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#admin-logout').addEventListener('click', async () => {
    await api('auth.php?action=admin_logout', {});
    location.replace('admin-login.html');
  });
});

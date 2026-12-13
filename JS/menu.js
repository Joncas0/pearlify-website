const SERIES = { classic: 'Classic series', premium: 'Premium series', oreo: 'Oreo series', fruity: 'Fruity series' };
const menuEl = $('#menu');
const filter = $('.series-filter');

loadMenu().then(({ drinks }) => {
  const series = Object.entries(SERIES).filter(([key]) => drinks.some((d) => d.category === key));
  menuEl.innerHTML = html`${series.map(([key, title]) => html`
    <section class="series" data-series="${key}">
      <h2>${title}</h2>
      <div class="shelf">
        ${drinks.filter((d) => d.category === key).map((d) => html`
          <a class="shelf-item" href="product.html?id=${d.id}">
            <img src="../${d.image}" alt="" loading="${key === series[0][0] ? 'eager' : 'lazy'}">
            <span class="shelf-label"><b>${d.name}</b><span>${peso(d.price)}</span></span>
          </a>`)}
      </div>
    </section>`)}`;

  filter.addEventListener('click', (event) => {
    const chosen = event.target.dataset.series;
    if (!chosen) return;
    filter.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b === event.target));
    menuEl.querySelectorAll('.series').forEach((s) => { s.hidden = chosen !== 'all' && s.dataset.series !== chosen; });
    if (scrollY > menuEl.offsetTop) menuEl.scrollIntoView();
  });
  // Home links straight to one series, like menu.html#fruity
  filter.querySelector(`[data-series="${CSS.escape(location.hash.slice(1))}"]`)?.click();
}).catch((err) => showLoadError(menuEl, err));

const board = $('#dashboard');
const period = $('#period');
const PERIODS = { today: 'today', week: 'in the last 7 days', month: 'in the last 30 days' };
const SERIES_COLORS = { classic: '#D9541E', fruity: '#2E8B57', premium: '#7A5BC7', oreo: '#B8860B' };

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const placedAt = (order) => new Date(order.timestamps.order_received);
const sum = (list, value) => list.reduce((total, item) => total + value(item), 0);

// The lowest round axis top that divides into four equal, whole steps
function axisTop(max) {
  for (let size = 1; ; size *= 10) {
    for (const step of [1, 1.5, 2, 2.5, 3, 4, 5, 7.5]) {
      if (Number.isInteger(step * size) && step * size * 4 >= max) return step * size * 4;
    }
  }
}

/** rows: [{ label, full, value }]. every: how many columns share one axis label. */
function columnChart(rows, format, { height = 260, every = 1, heading }) {
  const top = axisTop(Math.max(1, ...rows.map((r) => r.value)));
  return html`
    <div class="chart" style="--h: ${height}px">
      <div class="y" aria-hidden="true">${[4, 3, 2, 1, 0].map((i) => html`<span>${format((top / 4) * i)}</span>`)}</div>
      <div class="plot" aria-hidden="true">${rows.map((r) => html`
        <div class="col" style="--v: ${(r.value / top) * 100}%">
          ${r.value > 0 && html`<div class="fill"></div>`}<span class="tip">${r.full}: ${format(r.value)}</span>
        </div>`)}</div>
      <div class="x" aria-hidden="true">${rows.map((r, i) => html`<span class="${(i / every) % 2 === 1 && 'minor'}">${i % every === 0 && r.label}</span>`)}</div>
    </div>
    <details class="as-table"><summary>Show as a table</summary><div><table>
      <thead><tr><th>Time</th><th class="right">${heading}</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr><td>${r.full}</td><td class="right">${format(r.value)}</td></tr>`)}</tbody>
    </table></div></details>`;
}

// Covers shop hours, and stretches when an order falls outside them
function byHour(orders, value) {
  const hours = orders.map((o) => placedAt(o).getHours());
  const first = Math.min(9, ...hours), last = Math.max(21, ...hours);
  return Array.from({ length: last - first + 1 }, (_, i) => first + i).map((h) => ({
    label: hourLabel(h), full: hourLabel(h), value: sum(orders.filter((o) => placedAt(o).getHours() === h), value),
  }));
}

function byDay(orders, days, value) {
  return Array.from({ length: days }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (days - 1 - i));
    return {
      label: day.toLocaleDateString('en-PH', days > 7 ? { month: 'short', day: 'numeric' } : { weekday: 'short' }),
      full: day.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' }),
      value: sum(orders.filter((o) => placedAt(o).toDateString() === day.toDateString()), value),
    };
  });
}

function drinkTotals(orders) {
  const drinks = new Map();
  for (const item of orders.flatMap((o) => o.items)) {
    const entry = drinks.get(item.name) ?? { ...item, sold: 0 };
    entry.sold += item.quantity;
    drinks.set(item.name, entry);
  }
  return [...drinks.values()].sort((a, b) => b.sold - a.sold);
}

function seriesCard(drinks) {
  const total = sum(drinks, (d) => d.sold);
  const rows = Object.keys(SERIES_COLORS).map((key) => ({ key, sold: sum(drinks.filter((d) => d.category === key), (d) => d.sold) }));
  return html`
    <section class="card"><h2>Drinks by series</h2>
      <div class="share" aria-hidden="true">${rows.filter((r) => r.sold).map((r) => html`<i style="--n: ${r.sold}; --c: ${SERIES_COLORS[r.key]}"></i>`)}</div>
      <ul class="legend-list">${rows.map((r) => html`
        <li><i style="--c: ${SERIES_COLORS[r.key]}"></i><span>${SERIES[r.key]}</span><span class="num">${r.sold} sold, ${Math.round((r.sold / total) * 100)}%</span></li>`)}</ul>
    </section>`;
}

function alertList(orders, drinks, waiting) {
  const revenue = sum(orders, (o) => o.total);
  const alerts = [
    waiting > 0 && html`${plural(waiting, 'new order')} waiting to be started<a href="admin-orders.html">Open orders</a>`,
    drinks[0]?.sold > 10 && html`${drinks[0].name} is selling fast, ${drinks[0].sold} sold ${PERIODS[period.value]}. Check the stock<a href="admin-drinks.html">Open drinks</a>`,
    orders.length > 5 && revenue / orders.length < 200 && html`The average order is only ${peso(Math.round(revenue / orders.length))}. A bundle or add-on promo may help`,
  ].filter(Boolean);
  return alerts.length > 0 && html`<div class="alerts">${alerts.map((a) => html`<p>${icon('alert')}<span>${a}</span></p>`)}</div>`;
}

function render({ orders: all, waiting }) {
  const orders = all.filter((o) => o.status !== 'cancelled');
  const drinks = drinkTotals(orders);
  const alerts = alertList(orders, drinks, waiting);
  if (!orders.length) {
    board.innerHTML = html`${alerts}<div class="card empty">No orders ${PERIODS[period.value]}. Sales show up here as soon as the first one comes in.</div>`;
    return;
  }
  const revenue = sum(orders, (o) => o.total);
  const hours = byHour(orders, () => 1);
  const peak = hours.reduce((best, h) => (h.value > best.value ? h : best));
  const today = period.value === 'today';
  const days = period.value === 'week' ? 7 : 30;
  board.innerHTML = html`${alerts}
    <section class="card stats" aria-label="Totals ${PERIODS[period.value]}">
      <p class="stat"><span>Revenue</span><b>${peso(revenue)}</b></p>
      <p class="stat"><span>Orders</span><b>${orders.length}</b></p>
      <p class="stat"><span>Average order</span><b>${peso(Math.round(revenue / orders.length))}</b></p>
      <p class="stat"><span>Busiest hour</span><b>${peak.full}</b></p>
    </section>
    <div class="dash">
      <section class="card"><h2>${today ? 'Revenue by hour' : 'Revenue by day'}</h2>
        ${columnChart(today ? byHour(orders, (o) => o.total) : byDay(orders, days, (o) => o.total), peso, { every: today ? 3 : days > 7 ? 7 : 1, heading: 'Revenue' })}
      </section>
      <section class="card"><h2>Top drinks</h2>
        <ul class="ranked">${drinks.slice(0, 5).map((d) => html`
          <li><img src="../${d.image}" alt=""><span>${d.name}</span><span class="num">${d.sold} sold</span><span class="track"><i style="--v: ${(d.sold / drinks[0].sold) * 100}%"></i></span></li>`)}</ul>
      </section>
      <section class="card"><h2>Orders by hour of the day</h2>
        ${columnChart(hours, (n) => n, { height: 150, every: 3, heading: 'Orders' })}
      </section>
      ${seriesCard(drinks)}
    </div>
    <p class="muted" style="margin-top: 16px">Cancelled orders are not counted.</p>`;
}

async function load() {
  try {
    render(await admin(`orders&period=${period.value}`));
  } catch (err) {
    showLoadError(board, err);
  }
}

period.addEventListener('change', load);
load();

const el = $('#reviews');

admin('reviews').then(({ reviews }) => {
  if (!reviews.length) {
    el.innerHTML = html`<div class="card empty">No reviews yet. Customers can leave one from their order page after a delivery.</div>`;
    return;
  }
  const average = reviews.reduce((total, r) => total + r.rating, 0) / reviews.length;
  $('.page-head').insertAdjacentHTML('beforeend', html`<p class="review-sum"><b>${average.toFixed(1)}</b>${ratingStars(average)}<span class="muted">${plural(reviews.length, 'review')}</span></p>`);
  el.innerHTML = html`<ul class="card table-wrap reviews">${reviews.map((r) => html`
    <li>
      <div class="meta">${ratingStars(r.rating)}<b>${r.name}</b><span class="muted">${dateTime(r.date)}</span><span class="muted">${r.order}</span></div>
      ${r.comment && html`<p>${r.comment}</p>`}
    </li>`)}</ul>`;
}).catch((err) => showLoadError(el, err));

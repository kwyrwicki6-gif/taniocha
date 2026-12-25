'use strict';

const state = { products: [], categories: [], category: '', cart: new Map() };
const $ = (sel) => document.querySelector(sel);

function esc(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}
function zl(grosze) {
  return (grosze / 100).toFixed(2).replace('.', ',') + ' zł';
}

async function loadProducts() {
  const q = $('#search').value.trim();
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (state.category) params.set('category', state.category);
  $('#products-status').textContent = 'Ładowanie produktów…';
  try {
    const res = await fetch('/api/products?' + params);
    const data = await res.json();
    state.products = data.products || [];
    state.categories = data.categories || [];
    renderCategories();
    renderProducts();
    $('#products-status').textContent = state.products.length
      ? '' : 'Brak produktów dla tego wyszukiwania.';
  } catch {
    $('#products-status').textContent = 'Nie udało się wczytać produktów. Odśwież stronę.';
  }
}

function renderCategories() {
  const box = $('#categories');
  const all = ['', ...state.categories];
  box.innerHTML = all.map((cat) =>
    `<button type="button" class="chip${state.category === cat ? ' active' : ''}" data-cat="${esc(cat)}">${esc(cat || 'Wszystkie')}</button>`
  ).join('');
  box.querySelectorAll('.chip').forEach((btn) => btn.addEventListener('click', () => {
    state.category = btn.dataset.cat;
    loadProducts();
  }));
}

function renderProducts() {
  const grid = $('#products');
  grid.innerHTML = state.products.map((p, i) => `
    <article class="card">
      ${p.image_url
        ? `<img class="product-img" src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.outerHTML='<div class=&quot;tile tile-${i % 4}&quot; aria-hidden=&quot;true&quot;>${esc(p.name.charAt(0))}</div>'">`
        : `<div class="tile tile-${i % 4}" aria-hidden="true">${esc(p.name.charAt(0))}</div>`}
      <p class="cat">${esc(p.category)}</p>
      <h3>${esc(p.name)}</h3>
      <p class="price">${zl(p.price_grosze)} <small>cena orientacyjna</small></p>
      <p class="delivery">Przewidywana dostawa: ${esc(p.delivery_label || '8–14 dni')}</p>
      <button type="button" data-add="${esc(p.id)}">Dodaj do koszyka</button>
    </article>`).join('');
  grid.querySelectorAll('[data-add]').forEach((btn) => btn.addEventListener('click', () => {
    const id = btn.dataset.add;
    state.cart.set(id, (state.cart.get(id) || 0) + 1);
    renderCart();
  }));
}

function cartEntries() {
  return [...state.cart.entries()]
    .map(([id, qty]) => ({ product: state.products.find((p) => p.id === id) || allProducts.get(id), qty }))
    .filter((e) => e.product);
}
const allProducts = new Map();

function renderCart() {
  const entries = cartEntries();
  const count = entries.reduce((s, e) => s + e.qty, 0);
  $('#cart-count').textContent = count;
  $('#cart').hidden = count === 0;
  $('#cart-items').innerHTML = entries.map(({ product, qty }) => `
    <div class="cart-row">
      <span>${esc(product.name)}<br><small>${zl(product.price_grosze)} / szt.</small></span>
      <span class="qty">
        <button type="button" data-dec="${esc(product.id)}" aria-label="Mniej">−</button>
        ${qty}
        <button type="button" data-inc="${esc(product.id)}" aria-label="Więcej">+</button>
      </span>
      <strong>${zl(product.price_grosze * qty)}</strong>
    </div>`).join('');
  $('#cart-total').textContent = zl(entries.reduce((s, e) => s + e.product.price_grosze * e.qty, 0));
  document.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => {
    state.cart.set(b.dataset.inc, state.cart.get(b.dataset.inc) + 1); renderCart();
  }));
  document.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => {
    const next = state.cart.get(b.dataset.dec) - 1;
    if (next <= 0) state.cart.delete(b.dataset.dec); else state.cart.set(b.dataset.dec, next);
    renderCart();
  }));
}

$('#cart-button').addEventListener('click', () => {
  if (state.cart.size) $('#cart').scrollIntoView({ behavior: 'smooth' });
});
let searchTimer;
$('#search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadProducts, 250);
});

$('#order-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  const body = {
    customer: {
      name: data.get('name'), phone: data.get('phone'), email: data.get('email'),
      address: data.get('address'), city: data.get('city'), postal_code: data.get('postal_code'),
    },
    note: data.get('note'),
    payment_method: data.get('payment_method') || 'blik',
    website: data.get('website'),
    accept_terms: data.get('accept_terms') === 'on',
    items: [...state.cart.entries()].map(([id, qty]) => ({ id, qty })),
  };
  $('#order-error').textContent = '';
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Nie udało się złożyć zamówienia.');
    state.cart.clear();
    renderCart();
    form.reset();
    let paymentHtml = `<p>${esc(result.payment_note || '')}</p>`;
    if (result.payment) {
      const p = result.payment;
      paymentHtml += '<ul>'
        + (p.recipient ? `<li>Odbiorca: <strong>${esc(p.recipient)}</strong></li>` : '')
        + (p.account ? `<li>Numer konta: <strong>${esc(p.account)}</strong></li>` : '')
        + (p.blik_phone ? `<li>BLIK na telefon: <strong>${esc(p.blik_phone)}</strong></li>` : '')
        + `<li>Kwota: <strong>${zl(p.amount_grosze)}</strong></li>`
        + `<li>Tytuł przelewu: <strong>${esc(p.title)}</strong></li></ul>`;
      if (p.method_label) paymentHtml = `<p>Metoda płatności: <strong>${esc(p.method_label)}</strong></p>` + paymentHtml;
    }
    $('#order-done').innerHTML =
      `Zamówienie przyjęte! Numer zamówienia: <strong>${esc(result.number)}</strong>, `
      + `razem orientacyjnie ${zl(result.total_grosze)} bez dostawy.` + paymentHtml;
    $('#cart').hidden = false;
    $('#order-done').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    $('#order-error').textContent = err.message;
  }
});

$('#owner-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const code = new FormData(event.target).get('code');
  $('#owner-error').textContent = '';
  try {
    const res = await fetch('/api/owner/orders', { headers: { 'x-owner-code': code } });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Nie udało się pobrać zamówień.');
    const s = data.summary;
    $('#owner-orders').innerHTML =
      `<p><strong>Zamówienia: ${s.orders_count}, sztuki: ${s.items_count}, `
      + `marża razem: ${zl(s.margin_grosze)}</strong> (0,10 zł za sztukę)</p>`
      + data.orders.map((o) => `
        <div class="order">
          <strong>${esc(o.number)}</strong> · ${esc(o.created_at)} · ${esc(o.status)}<br>
          ${esc(o.customer_name)}, tel. ${esc(o.phone)}${o.email ? ', ' + esc(o.email) : ''}<br>
          ${esc(o.address)}, ${esc(o.postal_code)} ${esc(o.city)}<br>
          ${o.items.map((i) => `${esc(i.name)} × ${i.qty} (${zl(i.price_grosze * i.qty)})`
            + (i.sourceUrl
              ? ` — <a href="${esc(i.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(i.source_label || 'Kup produkt')}</a>`
              : ' — brak linku źródłowego')).join('<br>')}<br>
          Razem: <strong>${zl(o.total_grosze)}</strong>, marża: ${zl(o.margin_grosze)}<br>
          Płatność: <strong>${esc(o.payment_method_label || o.payment_method || 'nie podano')}</strong>
          ${o.note ? '<br>Uwagi: ' + esc(o.note) : ''}
          <br><label>Powiadomienie o zamówieniu do skopiowania
            <textarea readonly rows="8" style="width:100%">${esc(o.owner_notification || '')}</textarea>
          </label>
          <button type="button" data-copy-notification>Kopiuj powiadomienie</button>
        </div>`).join('');
    document.querySelectorAll('[data-copy-notification]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const text = btn.parentElement.querySelector('textarea').value;
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = 'Skopiowano';
        } catch {
          btn.parentElement.querySelector('textarea').select();
          btn.textContent = 'Zaznaczono — skopiuj ręcznie';
        }
      });
    });
  } catch (err) {
    $('#owner-error').textContent = err.message;
  }
});

// Pierwsze wczytanie: pełny katalog zapamiętujemy do koszyka.
(async () => {
  await loadProducts();
  state.products.forEach((p) => allProducts.set(p.id, p));
})();

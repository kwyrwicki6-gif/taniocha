// Testy API Taniochy na lokalnym SQLite (w pamięci).
import assert from 'node:assert';
import fs from 'node:fs';
import { createApp, _resetRateLimits } from '../app.mjs';
import { createQuery } from '../db.mjs';

let passed = 0;
function ok(name, cond) {
  assert.ok(cond, name);
  passed++;
  console.log('OK:', name);
}
const req = (path, init = {}) => new Request('http://localhost' + path, init);
const post = (body) => req('/api/orders', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});
const validOrder = {
  customer: {
    name: 'Jan Testowy', phone: '600 100 200', email: 'jan@example.pl',
    address: 'ul. Testowa 1', city: 'Szczecinek', postal_code: '78-400',
  },
  note: '', website: '', accept_terms: true,
  items: [{ id: 'klocki-magnetyczne', qty: 2 }, { id: 'gniotek-realistyczny', qty: 1 }],
};

// --- Aplikacja z danymi do płatności ---
const db1 = await createQuery({});
const app = createApp({
  query: db1.query, ownerCode: 'sekret-wlasciciela',
  payment: { account: 'PL00 1234 5678', recipient: 'Krystian Testowy', blikPhone: '600100200' },
});

let res = await app(req('/api/health'));
ok('health', res.status === 200);

res = await app(req('/api/products'));
let data = await res.json();
ok('katalog ma 13 produktów', data.products.length === 13);
ok('ceny w groszach, najtańsza 1108', Math.min(...data.products.map((p) => p.price_grosze)) === 1108);
ok('katalog bez źródła i linków', !JSON.stringify(data).toLowerCase().includes('temu')
  && !JSON.stringify(data).includes('http')
  && !JSON.stringify(data).includes('sourceUrl'));
ok('kategorie obecne', data.categories.includes('Klocki'));

res = await app(req('/api/products?q=gniotek'));
data = await res.json();
ok('wyszukiwarka działa', data.products.length === 1 && data.products[0].name.toLowerCase().includes('gniotek'));

res = await app(req('/api/products?category=Klocki'));
data = await res.json();
ok('filtr kategorii działa', data.products.length === 2);

// Zamówienie: 2×6626 + 1×1152 = 14404 gr, marża 3 szt. × 10 gr = 30 gr.
res = await app(post(validOrder));
data = await res.json();
ok('zamówienie przyjęte (201)', res.status === 201);
ok('numer zamówienia TAN-XXXXXX', /^TAN-[A-Z2-9]{6}$/.test(data.number));
ok('suma liczona serwerowo', data.total_grosze === 14404);
ok('potwierdzenie zamówienia bez źródła i linków', !JSON.stringify(data).toLowerCase().includes('temu')
  && !JSON.stringify(data).includes('sourceUrl'));
ok('dane do płatności po zamówieniu', data.payment.account === 'PL00 1234 5678'
  && data.payment.blik_phone === '600100200'
  && data.payment.title === 'Zamówienie ' + data.number
  && data.payment.amount_grosze === 14404);

// Walidacja
res = await app(post({ ...validOrder, accept_terms: false }));
ok('bez akceptacji regulaminu 422', res.status === 422);
res = await app(post({ ...validOrder, customer: { ...validOrder.customer, postal_code: '78400' } }));
ok('zły kod pocztowy 422', res.status === 422);
res = await app(post({ ...validOrder, items: [{ id: 'nie-ma', qty: 1 }] }));
ok('nieznany produkt 422', res.status === 422);
res = await app(post({ ...validOrder, items: [] }));
ok('pusty koszyk 422', res.status === 422);
res = await app(post({ ...validOrder, website: 'http://spam.example' }));
ok('honeypot odrzuca bota', res.status === 400);
res = await app(req('/api/orders', { method: 'POST', body: 'nie-json' }));
ok('zły JSON 400', res.status === 400);

// Panel właściciela
res = await app(req('/api/owner/orders'));
ok('panel bez kodu 401', res.status === 401);
res = await app(req('/api/owner/orders', { headers: { 'x-owner-code': 'zly' } }));
ok('panel ze złym kodem 401', res.status === 401);
res = await app(req('/api/owner/orders', { headers: { 'x-owner-code': 'sekret-wlasciciela' } }));
data = await res.json();
ok('panel z kodem 200', res.status === 200);
ok('zamówienie zapisane w bazie', data.orders.length === 1 && data.orders[0].customer_name === 'Jan Testowy');
ok('marża zamówienia 30 gr', data.orders[0].margin_grosze === 30);
ok('suma marży w panelu', data.summary.margin_grosze === 30 && data.summary.items_count === 3);
ok('panel właściciela ma linki źródłowe przy pozycjach',
  data.orders[0].items.every((i) => /^https:\/\/www\.temu\.com\/pl\/goods\.html\?goods_id=\d+$/.test(i.sourceUrl || ''))
  && data.orders[0].items[0].source_label === 'Kup na Temu');
ok('powiadomienie właściciela ma numer, kwoty i linki',
  data.orders[0].owner_notification.includes(data.orders[0].number)
  && data.orders[0].owner_notification.includes('144,04 zł')
  && data.orders[0].owner_notification.includes('Kup na Temu: https://www.temu.com/pl/goods.html?goods_id='));

// --- Aplikacja bez danych do płatności i bez kodu właściciela ---
_resetRateLimits();
const db2 = await createQuery({});
const app2 = createApp({ query: db2.query, ownerCode: undefined, payment: {} });
res = await app2(post(validOrder));
data = await res.json();
ok('bez zmiennych płatności: payment null', res.status === 201 && data.payment === null);
ok('bez zmiennych płatności: jasna informacja', /potwierdzone przez sprzedawcę/.test(data.payment_note));
res = await app2(req('/api/owner/orders', { headers: { 'x-owner-code': 'cokolwiek' } }));
ok('bez OWNER_CODE panel 503', res.status === 503);

// Pliki statyczne i brak źródła w public/
for (const f of ['index.html', 'app.js', 'styles.css', 'regulamin.html', 'prywatnosc.html', '_headers']) {
  const content = fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
  ok('public/' + f + ' istnieje i nie wspomina źródła', content.length > 100 && !content.toLowerCase().includes('temu'));
}
const index = fs.readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
ok('strona po polsku, nazwa Taniocha', index.includes('lang="pl"') && index.includes('Taniocha'));
ok('ceny orientacyjne na stronie', index.includes('orientacyjne'));

db1.close(); db2.close();
console.log(`\nSmoke: ${passed} testów OK`);

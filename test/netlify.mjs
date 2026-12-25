// Test wrappera Netlify Functions: ścieżka /.netlify/functions/api/*
// normalizowana do /api/*, IP klienta trafia do rate limitu.
import assert from 'node:assert';
import { createApiHandler, normalizeRequest } from '../netlify/functions/api.mjs';
import { createQuery } from '../db.mjs';

let passed = 0;
function ok(name, cond) { assert.ok(cond, name); passed++; console.log('OK:', name); }

const normalized = normalizeRequest(
  new Request('https://taniocha.example/.netlify/functions/api/products'),
  { ip: '203.0.113.7' },
);
ok('normalizacja ścieżki', new URL(normalized.url).pathname === '/api/products');
ok('IP klienta w nagłówku', normalized.headers.get('x-forwarded-for') === '203.0.113.7');

const db = await createQuery({});
const handler = createApiHandler({ query: db.query, ownerCode: 'kod', payment: {} });

let res = await handler(new Request('https://taniocha.example/.netlify/functions/api/products'), { ip: '203.0.113.7' });
let data = await res.json();
ok('funkcja zwraca katalog', res.status === 200 && data.products.length === 13);

res = await handler(new Request('https://taniocha.example/.netlify/functions/api/orders', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    customer: { name: 'Anna Testowa', phone: '600100200', email: '', address: 'ul. Polna 2', city: 'Szczecinek', postal_code: '78-400' },
    accept_terms: true, items: [{ id: 'fingerboardy-6w1', qty: 1 }],
  }),
}), { ip: '203.0.113.7' });
data = await res.json();
ok('funkcja przyjmuje zamówienie', res.status === 201 && /^TAN-/.test(data.number));

db.close();
console.log(`\nNetlify: ${passed} testów OK`);

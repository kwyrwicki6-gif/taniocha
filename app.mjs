// API Taniochy — handler w stylu fetch (Request -> Response), wspólny dla
// Netlify Functions i lokalnego serwera. Baza wstrzykiwana jako query().
import { PRODUCTS, CATEGORIES, productById, DELIVERY } from './catalog.mjs';

export const PAYMENT_METHODS = {
  blik: 'BLIK',
  cod: 'Za pobraniem',
  transfer: 'Przelew',
};

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: SECURITY_HEADERS });
}

// Prosty rate limit w pamięci (per instancja funkcji / proces).
const buckets = new Map();
function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  buckets.set(key, arr);
  return arr.length > limit;
}
export function _resetRateLimits() { buckets.clear(); }

function clientIp(request) {
  return (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const ba = enc.encode(String(a));
  const bb = enc.encode(String(b));
  let diff = ba.length ^ bb.length;
  const len = Math.max(ba.length, bb.length);
  for (let i = 0; i < len; i++) diff |= (ba[i] || 0) ^ (bb[i] || 0);
  return diff === 0;
}

const ORDER_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function orderNumber() {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return 'TAN-' + [...bytes].map((b) => ORDER_ALPHABET[b % ORDER_ALPHABET.length]).join('');
}

function clean(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function validateOrder(body) {
  const errors = [];
  const c = body && typeof body === 'object' ? body : {};
  const customer = {
    name: clean(c.customer?.name, 80),
    phone: clean(c.customer?.phone, 20),
    email: clean(c.customer?.email, 120),
    address: clean(c.customer?.address, 160),
    city: clean(c.customer?.city, 80),
    postal_code: clean(c.customer?.postal_code, 10),
  };
  const note = clean(c.note, 500);
  const payment_method = clean(c.payment_method, 20) || 'blik';
  if (!PAYMENT_METHODS[payment_method]) errors.push('Wybierz metodę płatności: BLIK, za pobraniem albo przelew.');
  if (customer.name.length < 3) errors.push('Podaj imię i nazwisko.');
  if (!/^[+\d][\d\s-]{6,18}$/.test(customer.phone)) errors.push('Podaj poprawny numer telefonu.');
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) errors.push('Podaj poprawny adres e-mail.');
  if (customer.address.length < 5) errors.push('Podaj adres dostawy.');
  if (customer.city.length < 2) errors.push('Podaj miejscowość.');
  if (!/^\d{2}-\d{3}$/.test(customer.postal_code)) errors.push('Podaj kod pocztowy w formacie 00-000.');
  if (c.accept_terms !== true) errors.push('Zaakceptuj regulamin i politykę prywatności.');

  const rawItems = Array.isArray(c.items) ? c.items : [];
  if (rawItems.length === 0 || rawItems.length > 50) errors.push('Koszyk jest pusty albo za duży.');
  const items = [];
  let total = 0;
  for (const raw of rawItems) {
    const product = productById.get(raw?.id);
    const qty = Number(raw?.qty);
    if (!product) { errors.push('W koszyku jest nieznany produkt.'); break; }
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) { errors.push('Nieprawidłowa liczba sztuk.'); break; }
    // Snapshot pozycji zamówienia zawiera sourceUrl wyłącznie dla właściciela;
    // odpowiedź do klienta go nie zwraca.
    items.push({
      id: product.id, name: product.name, qty,
      price_grosze: product.price_grosze, sourceUrl: product.sourceUrl || null,
    });
    total += product.price_grosze * qty;
  }
  return { errors, customer, note, items, total_grosze: total, payment_method };
}

// payment: { account, recipient, blikPhone } wyłącznie ze zmiennych
// środowiskowych (PAYMENT_ACCOUNT, PAYMENT_RECIPIENT, PAYMENT_BLIK_PHONE).
// Klient płaci pełną cenę na konto sprzedawcy; marża 0,10 zł/szt. zostaje
// u sprzedawcy po opłaceniu kosztu produktu. Dane do płatności pokazujemy
// dopiero w odpowiedzi na złożone zamówienie, nigdy w katalogu.
export function createApp({ query, ownerCode, payment = {} }) {
  const paymentInfo = (number, total_grosze, method) => {
    const account = clean(payment.account, 40);
    const recipient = clean(payment.recipient, 120);
    const blikPhone = clean(payment.blikPhone, 20);
    const base = { method, method_label: PAYMENT_METHODS[method], delivery: DELIVERY };
    if (method === 'cod') {
      return {
        ...base,
        payment: { method, method_label: PAYMENT_METHODS[method], amount_grosze: total_grosze, title: 'Zamówienie ' + number },
        payment_note: 'Płacisz za pobraniem przy odbiorze przesyłki. Ostateczny koszt dostawy '
          + 'potwierdzi sprzedawca przed wysyłką. Przewidywana dostawa: ' + DELIVERY.label + '.',
      };
    }
    if (method === 'blik' && !blikPhone) {
      return {
        ...base, payment: null,
        payment_note: 'Wybrałeś płatność BLIK. Dane do płatności BLIK zostaną potwierdzone przez sprzedawcę przed płatnością. '
          + 'Przewidywana dostawa: ' + DELIVERY.label + '.',
      };
    }
    if (!account && !blikPhone) {
      return {
        ...base, payment: null,
        payment_note: 'Dane do płatności zostaną potwierdzone przez sprzedawcę przed płatnością. '
          + 'Przewidywana dostawa: ' + DELIVERY.label + '.',
      };
    }
    return {
      ...base,
      payment: {
        method, method_label: PAYMENT_METHODS[method],
        recipient: recipient || null,
        account: method === 'transfer' ? (account || null) : null,
        blik_phone: method === 'blik' ? (blikPhone || null) : null,
        title: 'Zamówienie ' + number,
        amount_grosze: total_grosze,
      },
      payment_note: (method === 'blik'
        ? 'Zapłać BLIK-iem na numer telefonu poniżej (BLIK na telefon albo kod BLIK po potwierdzeniu ze sprzedawcą), w tytule/opisie podaj numer zamówienia. '
        : 'Zapłać przelewem na dane poniżej, w tytule podaj numer zamówienia. ')
        + 'Ostateczna cena i dostawa zostaną potwierdzone przez sprzedawcę przed wysyłką. '
        + 'Przewidywana dostawa: ' + DELIVERY.label + '.',
    };
  };
  return async function handle(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    try {
      if (request.method === 'GET' && path === '/api/health') {
        return json(200, { ok: true });
      }

      if (request.method === 'GET' && path === '/api/products') {
        const q = (url.searchParams.get('q') || '').toLowerCase();
        const category = url.searchParams.get('category') || '';
        const products = PRODUCTS.filter((p) =>
          (!category || p.category === category) &&
          (!q || p.name.toLowerCase().includes(q)))
          // Publiczne API nigdy nie zwraca sourceUrl ani źródła.
          .map((p) => ({
            id: p.id, name: p.name, category: p.category, price_grosze: p.price_grosze,
            image_url: p.imageUrl || null,
            delivery_days_min: DELIVERY.days_min, delivery_days_max: DELIVERY.days_max,
            delivery_label: DELIVERY.label,
          }));
        return json(200, { products, categories: CATEGORIES, delivery: DELIVERY });
      }

      if (request.method === 'POST' && path === '/api/orders') {
        if (rateLimited('order:' + clientIp(request), 10, 60 * 60 * 1000)) {
          return json(429, { error: 'Za dużo zamówień. Spróbuj ponownie za godzinę.' });
        }
        const text = await request.text();
        if (text.length > 20000) return json(413, { error: 'Zamówienie jest za duże.' });
        let body;
        try { body = JSON.parse(text); } catch { return json(400, { error: 'Nieprawidłowe dane zamówienia.' }); }
        // Honeypot: pole ukryte przed ludźmi; boty je wypełniają.
        if (clean(body?.website, 100)) return json(400, { error: 'Nieprawidłowe dane zamówienia.' });

        const { errors, customer, note, items, total_grosze, payment_method } = validateOrder(body);
        if (errors.length) return json(422, { error: errors[0], errors });

        for (let attempt = 0; attempt < 5; attempt++) {
          const number = orderNumber();
          try {
            await query(
              `INSERT INTO orders (number, customer_name, phone, email, address, city, postal_code, note, items, total_grosze, payment_method)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
              [number, customer.name, customer.phone, customer.email, customer.address,
               customer.city, customer.postal_code, note, JSON.stringify(items), total_grosze, payment_method],
            );
            return json(201, { number, total_grosze, status: 'nowe', ...paymentInfo(number, total_grosze, payment_method) });
          } catch (err) {
            if (!/unique|duplicate/i.test(String(err?.message || err)) || attempt === 4) throw err;
          }
        }
      }

      if (request.method === 'GET' && path === '/api/owner/orders') {
        if (!ownerCode) return json(503, { error: 'Panel właściciela nie jest skonfigurowany.' });
        if (rateLimited('owner:' + clientIp(request), 20, 15 * 60 * 1000)) {
          return json(429, { error: 'Za dużo prób. Spróbuj ponownie za 15 minut.' });
        }
        const given = request.headers.get('x-owner-code') || '';
        if (!timingSafeEqual(given, ownerCode)) return json(401, { error: 'Nieprawidłowy kod właściciela.' });
        const rows = await query(
          'SELECT number, customer_name, phone, email, address, city, postal_code, note, items, total_grosze, payment_method, status, created_at FROM orders ORDER BY id DESC LIMIT 200',
        );
        const zl = (g) => (g / 100).toFixed(2).replace('.', ',') + ' zł';
        let itemsCount = 0;
        const orders = rows.map((r) => {
          // Starsze zamówienia bez snapshotu linku uzupełniamy z katalogu po id.
          const items = JSON.parse(r.items).map((i) => ({
            ...i,
            sourceUrl: i.sourceUrl || productById.get(i.id)?.sourceUrl || null,
            source_label: 'Kup na Temu',
          }));
          const count = items.reduce((sum, i) => sum + i.qty, 0);
          itemsCount += count;
          const notification = [
            'Nowe zamówienie Taniocha: ' + r.number,
            'Klient: ' + r.customer_name + ', tel. ' + r.phone,
            'Adres: ' + r.address + ', ' + r.postal_code + ' ' + r.city,
            'Produkty:',
            ...items.map((i) =>
              '- ' + i.name + ' × ' + i.qty + ' = ' + zl(i.price_grosze * i.qty)
              + (i.sourceUrl ? '\n  Kup na Temu: ' + i.sourceUrl : '\n  Brak linku źródłowego')),
            'Razem: ' + zl(r.total_grosze) + ', marża: ' + zl(count * 10),
            'Płatność: ' + (PAYMENT_METHODS[r.payment_method] || r.payment_method || 'nie podano'),
            'Przewidywana dostawa: ' + DELIVERY.label,
          ].join('\n');
          // Marża: 0,10 zł (10 groszy) za każdą sztukę.
          return {
            ...r, payment_method_label: PAYMENT_METHODS[r.payment_method] || r.payment_method || null,
            items, items_count: count, margin_grosze: count * 10,
            owner_notification: notification,
          };
        });
        return json(200, {
          orders,
          summary: { orders_count: orders.length, items_count: itemsCount, margin_grosze: itemsCount * 10 },
        });
      }

      return json(404, { error: 'Nie znaleziono.' });
    } catch (err) {
      console.error('Błąd API:', err && err.message ? err.message : err);
      return json(500, { error: 'Błąd serwera. Spróbuj ponownie.' });
    }
  };
}

// Taniocha — Netlify Functions (darmowy plan, bez karty).
// Statyki z public/ serwuje CDN, /api/* trafia tutaj przez netlify.toml.
// Sekrety wyłącznie ze zmiennych środowiskowych Netlify:
// DATABASE_URL, OWNER_CODE, PAYMENT_ACCOUNT, PAYMENT_RECIPIENT, PAYMENT_BLIK_PHONE.
import { createApp } from '../../app.mjs';
import { createQuery } from '../../db.mjs';

export function normalizeRequest(request, context) {
  const url = new URL(request.url);
  const prefix = '/.netlify/functions/api';
  if (url.pathname === prefix || url.pathname.startsWith(prefix + '/')) {
    url.pathname = '/api' + url.pathname.slice(prefix.length);
  }
  const headers = new Headers(request.headers);
  const ip = (context && context.ip)
    || headers.get('x-nf-client-connection-ip')
    || (headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (ip && !headers.get('x-forwarded-for')) headers.set('x-forwarded-for', ip);
  return new Request(url, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    duplex: 'half',
  });
}

function env(name) {
  return globalThis.Netlify?.env?.get?.(name) || process.env[name] || undefined;
}

// Handler z wstrzykiwaną bazą — używany w testach.
export function createApiHandler({ query, ownerCode, payment }) {
  const app = createApp({ query, ownerCode, payment });
  return async (request, context) => app(normalizeRequest(request, context));
}

let cachedApp = null;
let cachedKey = null;

export default async (request, context) => {
  const databaseUrl = env('DATABASE_URL');
  if (!databaseUrl) {
    return new Response(JSON.stringify({ error: 'Brak konfiguracji bazy danych.' }), {
      status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }
  const ownerCode = env('OWNER_CODE');
  const payment = {
    account: env('PAYMENT_ACCOUNT'),
    recipient: env('PAYMENT_RECIPIENT'),
    blikPhone: env('PAYMENT_BLIK_PHONE'),
  };
  const key = [databaseUrl, ownerCode, payment.account, payment.recipient, payment.blikPhone].join('|');
  if (!cachedApp || cachedKey !== key) {
    const { query } = await createQuery({ databaseUrl });
    cachedApp = createApp({ query, ownerCode, payment });
    cachedKey = key;
  }
  return cachedApp(normalizeRequest(request, context));
};

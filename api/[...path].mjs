// Taniocha — Vercel Functions (darmowy plan Hobby, bez karty).
// Statyki z public/, /api/* trafia tutaj. Sekrety ze zmiennych środowiskowych:
// DATABASE_URL, OWNER_CODE, PAYMENT_ACCOUNT, PAYMENT_RECIPIENT, PAYMENT_BLIK_PHONE.
import { createApp } from '../app.mjs';
import { createQuery } from '../db.mjs';

let cachedApp = null;
let cachedKey = null;

export default {
  async fetch(request) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      return new Response(JSON.stringify({ error: 'Brak konfiguracji bazy danych.' }), {
        status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    const ownerCode = process.env.OWNER_CODE;
    const payment = {
      account: process.env.PAYMENT_ACCOUNT,
      recipient: process.env.PAYMENT_RECIPIENT,
      blikPhone: process.env.PAYMENT_BLIK_PHONE,
    };
    const key = [databaseUrl, ownerCode, payment.account, payment.recipient, payment.blikPhone].join('|');
    if (!cachedApp || cachedKey !== key) {
      const { query } = await createQuery({ databaseUrl });
      cachedApp = createApp({ query, ownerCode, payment });
      cachedKey = key;
    }
    return cachedApp(request);
  },
};

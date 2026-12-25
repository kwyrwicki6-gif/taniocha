# Taniocha

Sklep po polsku: katalog 93 produktów z 8 kategorii (dom i kuchnia,
elektronika, auto, narzędzia, uroda, sport, zwierzęta, zabawki),
wyszukiwarka, kategorie, zdjęcia produktów, koszyk i formularz zamówienia
z wyborem płatności: BLIK, za pobraniem albo przelew. Przewidywana
dostawa 8–14 dni (typowy czas źródła + 2 dni, orientacyjnie). Klient dostaje numer zamówienia
(TAN-XXXXXX). Ceny w katalogu to ceny końcowe sklepu (źródłowa + 0,10 zł);
źródło produktów i linki źródłowe nie są widoczne dla klienta — w kodzie
publicznym nie ma ich wcale, katalog startowy jest w `catalog.mjs`.

Klient płaci pełną cenę zamówienia przelewem/BLIK na konto sprzedawcy;
marża 0,10 zł za sztukę zostaje u sprzedawcy po opłaceniu kosztu produktu.
Panel właściciela pokazuje sumę marży (0,10 zł × liczba sztuk).

Ceny są oznaczone jako orientacyjne i potwierdzane przed płatnością,
razem z kosztem/czasem dostawy i zasadami zwrotu. Płatność ani wysyłka
nie dzieją się automatycznie.

## Architektura (jak „Fucha”)

- `public/` — statyczny frontend (index, regulamin, prywatność, CSS/JS).
- `netlify/functions/api.mjs` — Netlify Function z API (`/api/*`).
- `app.mjs` — logika API (handler fetch), wspólna dla Netlify i serwera lokalnego.
- `db.mjs` — baza: `DATABASE_URL` → Neon/Postgres; brak → lokalny SQLite.
- `catalog.mjs` — katalog (93 produkty, ceny w groszach, zdjęcia, linki źródłowe tylko dla właściciela).
- `server.mjs` — lokalny serwer (statyki + API).
- `test/` — testy smoke API i wrappera Netlify (SQLite w pamięci).

Zabezpieczenia: walidacja serwerowa, honeypot, rate limit zamówień
i prób kodu właściciela, escapowanie HTML na froncie, nagłówki
bezpieczeństwa (`public/_headers` + `netlify.toml` + odpowiedzi API),
suma zamówienia liczona serwerowo z katalogu.

## Zmienne środowiskowe (bez sekretów w kodzie)

| Zmienna | Wymagana | Opis |
|---|---|---|
| `DATABASE_URL` | tak (produkcja) | Connection string Neon/Postgres, np. `postgresql://…?sslmode=require` |
| `OWNER_CODE` | tak | Długi, losowy kod do panelu „Zamówienia” (nagłówek `x-owner-code`) |
| `PAYMENT_ACCOUNT` | opcjonalnie | Numer konta sprzedawcy do przelewów |
| `PAYMENT_RECIPIENT` | opcjonalnie | Nazwa odbiorcy przelewu |
| `PAYMENT_BLIK_PHONE` | opcjonalnie | Numer telefonu do BLIK-a |
| `PORT` | lokalnie | Port serwera lokalnego (domyślnie 3000) |

Dane do płatności pokazują się klientowi **dopiero po złożeniu zamówienia**
(w odpowiedzi API i na stronie potwierdzenia), nigdy w katalogu.
Jeśli `PAYMENT_ACCOUNT` i `PAYMENT_BLIK_PHONE` są puste, klient widzi
informację, że dane do płatności zostaną potwierdzone przez sprzedawcę.
Bez `OWNER_CODE` panel właściciela zwraca 503.

## Praca lokalna

```bash
npm ci
npm test
OWNER_CODE=twoj-kod npm start   # http://localhost:3000, baza SQLite w data/
```

## Wdrożenie jednym pakietem (Netlify + Neon, 0 zł, bez karty)

Uwaga o limitach: darmowy plan Netlify ma miesięczny limit kredytów
(buildy i funkcje). Dlatego wdrażaj **jednym pakietem**: jeden commit =
jeden build. Nie testuj zmian kolejnymi wdrożeniami; najpierw `npm test`
i serwer lokalny. Neon Free usypia po bezczynności — pierwsze zapytanie
po przerwie może trwać kilka sekund, dane nie znikają.

1. **Neon**: utwórz darmowy projekt (region Frankfurt), baza `neondb`.
   Skopiuj connection string (pooled, `sslmode=require`) — to `DATABASE_URL`.
   Schemat tabeli `orders` tworzy się automatycznie przy pierwszym zapytaniu.
2. **Repozytorium**: wgraj cały katalog `taniocha-app/` do jednego repo
   GitHub (bez `node_modules/`, `.env`, `data/*.sqlite` — są w `.gitignore`).
   Jedna gałąź `main`, jeden commit z kompletem plików.
3. **Netlify**: „Add new site → Import an existing project” z tego repo.
   Ustawienia bierze z `netlify.toml` (build `npm ci --omit=dev`,
   publish `public`, funkcje `netlify/functions`). Plan Free, bez karty.
4. **Zmienne środowiskowe** w Netlify: Site configuration →
   Environment variables (zakres: Functions) ustaw `DATABASE_URL`,
   `OWNER_CODE`, `PAYMENT_ACCOUNT`, `PAYMENT_RECIPIENT`,
   `PAYMENT_BLIK_PHONE`. Ustaw je **przed** pierwszym buildem, żeby
   nie robić drugiego wdrożenia.
5. **Jeden build** i weryfikacja: strona główna, `/api/health`,
   katalog, testowe zamówienie, panel właściciela z kodem
   (suma marży), `/regulamin`, `/prywatnosc`.
6. Nazwę strony w Netlify można zmienić na np. `taniocha`
   (adres `taniocha.netlify.app`, jeśli wolny) bez dodatkowego builda.

## Przed prawdziwą sprzedażą

- Uzupełnij dane sprzedawcy w `public/regulamin.html` i
  `public/prywatnosc.html` (miejsca w nawiasach kwadratowych) —
  to wersje robocze, bez wymyślonych danych firmy.
- Ustaw prawdziwe `PAYMENT_ACCOUNT`/`PAYMENT_BLIK_PHONE` i długi `OWNER_CODE`.
- Katalog aktualizuj ręcznie w `catalog.mjs` (cena końcowa = źródłowa + 10 gr),
  zmiany wdrażaj w dużych pakietach ze względu na kredyty Netlify.
- Pamiętaj: marża to 0,10 zł/szt. — przy zamówieniu klient płaci pełną
  cenę na konto sprzedawcy, a koszt produktu i dostawy trzeba opłacić
  z tej kwoty; potwierdź klientowi cenę i dostawę przed płatnością.

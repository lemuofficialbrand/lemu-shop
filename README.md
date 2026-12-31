# LEMU: negozio senza Shopify

Next.js (App Router), TypeScript, Tailwind CSS, Postgres con Drizzle, Stripe Checkout, email con Resend.

## Avvio sul computer

1. Copia `.env.example` in `.env`.
2. `docker compose up -d` (oppure un Postgres tuo in `DATABASE_URL`)
3. `npm install && npm run db:migrate && npm run db:seed`
4. `npm run dev`, poi apri http://localhost:3000

Il pagamento richiede `STRIPE_SECRET_KEY`. Per i webhook in locale: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`.

## Andare online

1. Crea un Postgres e imposta le variabili di `.env.example` sull'hosting. `SITE_URL` è il dominio pubblico.
2. Esegui migrate e seed sul database **prima** della build: le schede prodotto sono generate da lì.
3. In Stripe crea un webhook verso `/api/webhooks/stripe` con: `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `charge.refunded`.
4. Verifica il dominio mittente su Resend.
5. Chiama `/api/cron/maintenance` ogni 10-15 minuti con `Authorization: Bearer <CRON_SECRET>`.

## Uso quotidiano

- `npm run orders` elenca gli ordini; `npm run orders -- ship 12 CODICE` segna la spedizione e avvisa il cliente.
- Prezzi e testi: `data/catalog.json`, poi `npm run db:seed` (le giacenze non cambiano; `-- --reset-stock` le reimposta).
- Spedizioni, resi e prezzo barrato: `lib/config.ts`.

## Come funzionano le scorte

All'apertura del pagamento i pezzi vengono bloccati per 31 minuti (`reserved`). Il webhook di Stripe conferma l'ordine e li scala (`stock`); se il pagamento scade tornano in vendita. Ogni evento Stripe conta una volta sola.

## Struttura

`app/` pagine e API · `components/` interfaccia · `lib/db/` schema · `lib/orders.ts` ordini e scorte · `lib/email/` email · `tests/` Playwright · `docs/design-system.md` design system

## Test

`createdb lemu_test`, poi `npm run test:e2e`. Usa un finto Stripe locale: nessuna chiave, nessun addebito. `node scripts/vitals.cjs` misura LCP e CLS.

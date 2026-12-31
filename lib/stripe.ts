import Stripe from "stripe";

let client: Stripe | undefined;

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY mancante");
  if (client) return client;
  // Solo per i test: indirizza le chiamate a un finto server Stripe locale.
  const mock = process.env.STRIPE_MOCK_PORT;
  if (mock && !key.startsWith("sk_test_")) throw new Error("STRIPE_MOCK_PORT è ammesso solo con chiavi di test");
  client = new Stripe(key, mock ? { host: "127.0.0.1", port: Number(mock), protocol: "http", maxNetworkRetries: 0 } : { maxNetworkRetries: 2, timeout: 15_000 });
  return client;
}

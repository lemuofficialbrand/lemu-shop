import { client } from "../lib/db";
if (!process.env.DATABASE_URL?.endsWith("_test")) throw new Error("Rifiuto di svuotare un database che non finisce per _test");
await client`truncate products, orders, stripe_events restart identity cascade`;
await client.end();

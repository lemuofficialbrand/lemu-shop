/** npm run orders                      → ultimi ordini
 *  npm run orders -- ship 12 ABC123    → segna spedito e avvisa il cliente */
import { and, desc, eq, notInArray } from "drizzle-orm";
import { client, db } from "../lib/db";
import { orders } from "../lib/db/schema";
import { sendQueuedEmails } from "../lib/email";
import { money } from "../lib/money";
import { queueEmail } from "../lib/orders";

const [cmd, number, tracking] = process.argv.slice(2);
if (cmd === "ship") {
  if (!number || !tracking) throw new Error("Uso: npm run orders -- ship <numero> <tracking>");
  await db.transaction(async (tx) => {
    const [o] = await tx.update(orders).set({ status: "shipped", tracking }).where(and(eq(orders.number, Number(number)), eq(orders.status, "paid"))).returning();
    if (!o) throw new Error(`Ordine #${number} non trovato o non in stato "paid"`);
    if (o.email) await queueEmail(tx, o.id, "order_shipped", o.email);
  });
  console.log(`Ordine #${number} spedito. Email inviate ora: ${await sendQueuedEmails()}.`);
} else {
  const rows = await db.select().from(orders).where(notInArray(orders.status, ["expired", "failed", "pending"])).orderBy(desc(orders.number)).limit(30);
  console.table(rows.map((o) => ({ n: o.number, stato: o.status, totale: money(o.totalCents ?? 0), email: o.email, spedizione: o.shippingMethod, controllare: o.needsReview ? "SÌ" : "" })));
}
await client.end();

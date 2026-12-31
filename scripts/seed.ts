/** Carica data/catalog.json. Rieseguirlo aggiorna testi e prezzi; le giacenze esistenti restano, salvo --reset-stock. */
import { sql } from "drizzle-orm";
import catalog from "../data/catalog.json";
import { client, db } from "../lib/db";
import { productColors, products, variants } from "../lib/db/schema";

const resetStock = process.argv.includes("--reset-stock");
await db.transaction(async (tx) => {
  for (const [position, p] of catalog.entries()) {
    const values = { key: p.name.toLowerCase(), name: p.name, brand: p.brand, category: p.category, position };
    const [row] = await tx.insert(products).values(values).onConflictDoUpdate({ target: products.key, set: values }).returning();
    for (const [i, c] of p.colors.entries()) {
      const { sizes, source: _source, ...rest } = c;
      const color = { ...rest, productId: row!.id, position: i };
      const [cr] = await tx.insert(productColors).values(color).onConflictDoUpdate({ target: productColors.slug, set: color }).returning();
      for (const [size, stock] of Object.entries(sizes)) {
        const q = tx.insert(variants).values({ colorId: cr!.id, size, stock });
        const target = [variants.colorId, variants.size];
        if (resetStock) await q.onConflictDoUpdate({ target, set: { stock: sql`greatest(${stock}, ${variants.reserved})` } });
        else await q.onConflictDoNothing({ target });
      }
    }
  }
});
console.log(`Catalogo caricato: ${catalog.length} modelli.`);
await client.end();

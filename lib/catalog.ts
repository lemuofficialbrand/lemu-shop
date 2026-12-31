import { asc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import type { Category } from "./config";
import { db } from "./db";
import { productColors, products, variants } from "./db/schema";

export type SizeOption = { variantId: number; size: string; available: number };
export type Swatch = { slug: string; name: string; hex: string };
export type Item = {
  slug: string; name: string; brand: string; category: Category; color: string; hex: string; image: string;
  description: string[]; details: string[]; priceCents: number; previousPriceCents: number | null; sizes: SizeOption[]; swatches: Swatch[];
};

async function readCatalog(): Promise<Item[]> {
  const [colors, sizes] = await Promise.all([
    db.select({ c: productColors, p: products }).from(productColors).innerJoin(products, eq(productColors.productId, products.id))
      .orderBy(asc(products.position), asc(productColors.position)),
    db.select().from(variants).orderBy(asc(variants.size)),
  ]);
  return colors.map(({ c, p }) => ({
    slug: c.slug, name: p.name, brand: p.brand, category: p.category as Category, color: c.name, hex: c.hex, image: c.image,
    description: c.description, details: c.details, priceCents: c.priceCents, previousPriceCents: c.previousPriceCents,
    sizes: sizes.filter((v) => v.colorId === c.id).map((v) => ({ variantId: v.id, size: v.size, available: v.stock - v.reserved })),
    swatches: colors.filter((o) => o.c.productId === p.id).map((o) => ({ slug: o.c.slug, name: o.c.name, hex: o.c.hex })),
  }));
}

export const CATALOG_TAG = "catalog";
/** Catalogo in cache; checkout e webhook lo rinfrescano quando cambiano le scorte. */
export const getCatalog = unstable_cache(readCatalog, ["catalog-v1"], { tags: [CATALOG_TAG], revalidate: 300 });
export const getItem = async (slug: string) => (await getCatalog()).find((i) => i.slug === slug);
/** Lettura diretta, senza cache: per i controlli del carrello. */
export const readFresh = readCatalog;

export type Filters = { categoria?: string; taglia?: string; colore?: string; ordina?: string };
export function filterItems(items: Item[], f: Filters) {
  const out = items.filter((i) =>
    (!f.categoria || i.category === f.categoria) &&
    (!f.colore || i.color === f.colore) &&
    (!f.taglia || i.sizes.some((s) => s.size === f.taglia && s.available > 0)));
  if (f.ordina === "prezzo-crescente") out.sort((a, b) => a.priceCents - b.priceCents);
  if (f.ordina === "prezzo-decrescente") out.sort((a, b) => b.priceCents - a.priceCents);
  return out;
}

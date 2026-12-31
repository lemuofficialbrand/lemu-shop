import type { Metadata } from "next";
import Link from "next/link";
import { Filters } from "@/components/filters";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { ProductCard } from "@/components/product-card";
import { filterItems, getCatalog, type Filters as F } from "@/lib/catalog";
import { CATEGORIES, type Category } from "@/lib/config";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
async function read(searchParams: Props["searchParams"]): Promise<F> {
  const p = await searchParams;
  return { categoria: one(p.categoria), taglia: one(p.taglia), colore: one(p.colore), ordina: one(p.ordina) };
}
const heading = (f: F) => (f.categoria && Object.hasOwn(CATEGORIES, f.categoria) ? CATEGORIES[f.categoria as Category] : "Tutte le scarpe");

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const f = await read(searchParams);
  return { title: heading(f), alternates: { canonical: f.categoria ? `/scarpe?categoria=${encodeURIComponent(f.categoria)}` : "/scarpe" }, robots: f.taglia || f.colore || f.ordina ? { index: false } : undefined };
}

export default async function Shop({ searchParams }: Props) {
  const f = await read(searchParams);
  const all = await getCatalog();
  const items = filterItems(all, f);
  const sizes = [...new Set(all.flatMap((i) => i.sizes.map((s) => s.size)))].sort();
  const colors = [...new Map(all.map((i) => [i.color, i.hex]))].map(([name, hex]) => ({ name, hex }));
  return (
    <>
      <Header field="vino" current={f.categoria} />
      <main id="contenuto">
        <div data-field="vino" className="gutter pb-7 pt-6 lg:pb-10 lg:pt-10">
          <h1 className="display text-[clamp(2.3rem,8vw,7.5rem)] uppercase [overflow-wrap:anywhere]">{heading(f)}</h1>
        </div>
        <div className="gutter py-5"><Filters value={f} sizes={sizes} colors={colors} total={items.length} /></div>
        {items.length ? (
          <ul className="gutter grid grid-cols-2 gap-x-3 gap-y-8 pb-24 sm:gap-x-4 md:grid-cols-3 xl:grid-cols-4">
            {items.map((i, n) => <li key={i.slug}><ProductCard item={i} eager={n < 2} /></li>)}
          </ul>
        ) : (
          <div className="gutter flex flex-col items-start gap-5 pb-24 pt-10">
            <p className="title text-3xl">Nessuna scarpa con questi filtri.</p>
            <Link href="/scarpe" className="btn">Togli i filtri</Link>
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}

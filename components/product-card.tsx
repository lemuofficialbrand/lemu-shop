import Image from "next/image";
import Link from "next/link";
import type { Item } from "@/lib/catalog";
import { cutout, fieldFor } from "@/lib/fields";
import { money } from "@/lib/money";

export function ProductCard({ item, eager = false, sizes = "(min-width:1200px) 24vw, (min-width:768px) 31vw, 48vw" }: { item: Item; eager?: boolean; sizes?: string }) {
  const left = item.sizes.filter((s) => s.available > 0);
  return (
    <Link href={`/prodotti/${item.slug}`} className="card group flex h-full flex-col" data-testid="product-card">
      <div data-field={fieldFor(item.color)} className="card-stage relative aspect-[4/5] overflow-hidden">
        <Image src={cutout(item.slug)} alt={`${item.name}, ${item.color}`} fill sizes={sizes} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} className={`card-shoe object-contain p-[9%] ${left.length ? "" : "opacity-50"}`} />
        {!left.length && <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-note font-semibold text-ink">Esaurito</span>}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 pb-2 pt-3">
        <h3 className="font-semibold leading-snug">{item.name}</h3>
        <p className="text-note text-muted">{item.color}{item.swatches.length > 1 && `, ${item.swatches.length} colori`}</p>
        <p className="font-semibold tabular-nums">{money(item.priceCents)}</p>
      </div>
    </Link>
  );
}

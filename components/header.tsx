import Link from "next/link";
import { CATEGORIES } from "@/lib/config";
import type { Field } from "@/lib/fields";
import { CartButton } from "./cart-drawer";

/** Sta sopra il campo colore della pagina: con `field` lo porta con sé, senza eredita quello del contenitore. */
export function Header({ field, current }: { field?: Field; current?: string }) {
  return (
    <header data-field={field} className="relative z-20">
      <div className="gutter grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 py-3 lg:grid-cols-[1fr_auto_1fr] lg:py-5">
        <Link href="/" className="display w-fit py-1 text-[1.9rem]" aria-label="LEMU, pagina iniziale">LEMU</Link>
        <nav aria-label="Categorie" className="no-bar order-last col-span-2 -mx-(--gutter) overflow-x-auto px-(--gutter) lg:order-none lg:col-span-1 lg:mx-0 lg:px-0">
          <ul className="flex w-max gap-1 rounded-full bg-(--soft) p-1">
            {Object.entries(CATEGORIES).map(([key, label]) => (
              <li key={key}><Link href={`/scarpe?categoria=${key}`} aria-current={current === key ? "page" : undefined} className="pill text-note hover:bg-(--soft) aria-[current]:bg-(--btn) aria-[current]:text-(--btn-on)">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <div className="justify-self-end"><CartButton /></div>
      </div>
    </header>
  );
}

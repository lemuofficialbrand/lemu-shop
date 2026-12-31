import Image from "next/image";
import Link from "next/link";
import { DepthScene } from "@/components/depth-scene";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { Hero } from "@/components/hero";
import { ProductCard } from "@/components/product-card";
import { getCatalog } from "@/lib/catalog";
import { CATEGORIES, RETURN_DAYS, SHIPPING, type Category } from "@/lib/config";
import { cutout, type Field } from "@/lib/fields";
import { money } from "@/lib/money";

export const revalidate = 300;

const HERO = ["stivaletto-donna-con-cinturino-e-fibbia-dorata-cuoio", "stivaletto-donna-stile-chelsea-con-tacco-largo-bordeaux", "stivaletto-donna-elasticizzato-con-tacco-largo-blu", "chelsea-boot-donna-con-suola-carrarmato-nero"];
const DEPTH = ["refresh-sneaker-donna-con-platform-e-dettaglio-animalier-bianco", "stivaletto-donna-con-plateau-e-tacco-largo-cuoio", "mocassino-donna-effetto-camoscio-cuoio", "lumberjack-sneaker-donna-con-platform-taupe"];
const TILES: { category: Category; slug: string; field: Field; className: string }[] = [
  { category: "stivaletti", slug: "stivaletto-donna-elasticizzato-con-tacco-largo-blu", field: "cielo", className: "col-span-2 aspect-[4/3] lg:row-span-2 lg:aspect-auto" },
  { category: "stivali", slug: "stivale-donna-arricciato-con-tacco-a-spillo-bordeaux", field: "cipria", className: "aspect-[4/5] lg:aspect-square" },
  { category: "sneaker", slug: "sneaker-donna-con-platform-beige", field: "vino", className: "aspect-[4/5] lg:aspect-square" },
  { category: "decollete", slug: "decollete-donna-con-tacco-largo-nero", field: "ambra", className: "aspect-[4/5] lg:aspect-square" },
  { category: "basse", slug: "mocassino-donna-effetto-camoscio-cuoio", field: "sabbia", className: "aspect-[4/5] lg:aspect-square" },
];

export default async function Home() {
  const items = await getCatalog();
  const inStock = (i: (typeof items)[number]) => i.sizes.some((s) => s.available > 0);
  const picks = HERO.flatMap((slug) => items.filter((i) => i.slug === slug && inStock(i)));
  const shoes = (picks.length ? picks : items.slice(0, 4)).map(({ slug, name, color, priceCents }) => ({ slug, name, color, priceCents }));
  const deep = DEPTH.flatMap((slug) => items.filter((i) => i.slug === slug && inStock(i))).map(({ slug, name, color, priceCents }) => ({ slug, name, color, priceCents }));
  const bordeaux = items.filter((i) => i.color === "Bordeaux" && inStock(i));

  return (
    <>
      <Hero shoes={shoes} header={<Header />} />
      <main id="contenuto">
        <section aria-label="Categorie" className="grid grid-cols-2 lg:grid-cols-4">
          {TILES.map((t) => (
            <Link key={t.category} href={`/scarpe?categoria=${t.category}`} data-field={t.field} className={`card card-stage relative overflow-hidden focus-visible:-outline-offset-8 ${t.className}`}>
              <h2 className={`title absolute left-[var(--gutter)] top-5 z-10 lg:left-7 lg:top-6 ${t.category === "stivaletti" ? "text-[clamp(2.2rem,5vw,4.6rem)]" : "max-w-[9ch] text-[clamp(1.3rem,2.1vw,2rem)]"}`}>{CATEGORIES[t.category]}</h2>
              <Image src={cutout(t.slug)} alt="" fill sizes={t.category === "stivaletti" ? "(min-width:1024px) 50vw, 100vw" : "(min-width:1024px) 25vw, 50vw"} className={`card-shoe object-contain object-bottom ${t.category === "stivaletti" ? "px-[12%] pb-[7%] pt-[20%] lg:pt-[24%]" : "px-[9%] pb-[12%] pt-[30%]"}`} />
            </Link>
          ))}
        </section>

        {deep.length > 1 && <DepthScene shoes={deep} />}

        {bordeaux.length > 2 && (
          <section className="py-[clamp(4rem,9vw,8rem)]">
            <div className="gutter mb-8 flex flex-wrap items-end justify-between gap-4">
              <h2 className="title text-[clamp(2rem,5vw,4.5rem)] text-vino">Il bordeaux va con tutto.</h2>
              <Link href="/scarpe?colore=Bordeaux" className="link min-h-11 content-center font-semibold">Vedi i {bordeaux.length} modelli</Link>
            </div>
            <ul className="no-bar flex snap-x snap-mandatory scroll-px-(--gutter) gap-3 overflow-x-auto px-(--gutter) sm:gap-4" tabIndex={0} aria-label="Modelli bordeaux">
              {bordeaux.map((i) => <li key={i.slug} className="w-[68vw] shrink-0 snap-start sm:w-[38vw] lg:w-[24vw]"><ProductCard item={i} sizes="(min-width:1024px) 24vw, (min-width:640px) 38vw, 68vw" /></li>)}
            </ul>
          </section>
        )}

        <section data-field="sabbia" className="gutter grid gap-10 py-[clamp(4rem,8vw,7rem)] lg:grid-cols-[5fr_7fr] lg:gap-16">
          <h2 className="title text-[clamp(2rem,5vw,4.5rem)]">Le condizioni, senza sorprese.</h2>
          <dl className="grid content-start gap-7 text-[1.2rem] leading-snug sm:grid-cols-2">
            <div><dt className="mb-1 font-bold">Spedizione Standard</dt><dd>{SHIPPING.standard.cents ? money(SHIPPING.standard.cents) : "Gratuita"}. Arriva in {SHIPPING.standard.minDays}-{SHIPPING.standard.maxDays} giorni lavorativi.</dd></div>
            <div><dt className="mb-1 font-bold">Spedizione Express</dt><dd>{money(SHIPPING.express.cents)}. Arriva in {SHIPPING.express.minDays}-{SHIPPING.express.maxDays} giorni lavorativi.</dd></div>
            <div><dt className="mb-1 font-bold">Reso e cambio taglia</dt><dd>Hai {RETURN_DAYS} giorni dalla consegna. La spedizione di ritorno è a tuo carico.</dd></div>
            <div><dt className="mb-1 font-bold">Dubbi sulla taglia</dt><dd>Misura il piede con la <Link href="/guida-taglie" className="link">guida taglie</Link> o <Link href="/contatti" className="link">scrivici</Link>.</dd></div>
          </dl>
        </section>
      </main>
      <Footer />
    </>
  );
}

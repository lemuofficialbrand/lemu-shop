import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/buy-box";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { ProductCard } from "@/components/product-card";
import { Shoe3D } from "@/components/shoe-3d";
import { getCatalog, getItem } from "@/lib/catalog";
import { CATEGORIES, siteUrl } from "@/lib/config";
import { cutout, fieldFor } from "@/lib/fields";
import { money } from "@/lib/money";

export const revalidate = 300;
export const generateStaticParams = async () => (await getCatalog()).map(({ slug }) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const item = await getItem((await params).slug);
  if (!item) return {};
  return { title: `${item.name}, ${item.color}`, description: `${item.description[0]} ${money(item.priceCents)}.`, alternates: { canonical: `/prodotti/${item.slug}` }, openGraph: { images: [item.image] } };
}

export default async function ProductPage({ params }: Props) {
  const item = await getItem((await params).slug);
  if (!item) notFound();
  const field = fieldFor(item.color);
  const related = (await getCatalog()).filter((i) => i.category === item.category && i.name !== item.name && i.sizes.some((s) => s.available > 0));
  const start = related.length > 4 ? (item.slug.length * 7) % (related.length - 3) : 0;
  const [lead, ...rest] = item.description;
  const jsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: `${item.name}, ${item.color}`, description: item.description.join(" "), image: siteUrl() + item.image, brand: { "@type": "Brand", name: item.brand }, color: item.color,
    offers: { "@type": "Offer", url: `${siteUrl()}/prodotti/${item.slug}`, price: (item.priceCents / 100).toFixed(2), priceCurrency: "EUR", itemCondition: "https://schema.org/NewCondition", availability: `https://schema.org/${item.sizes.some((s) => s.available > 0) ? "InStock" : "OutOfStock"}` },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Header field={field} current={item.category} />
      <main id="contenuto">
        <div className="lg:grid lg:grid-cols-[7fr_5fr]">
          <div data-field={field} className="relative overflow-hidden">
            <div className="relative aspect-[5/4] lg:sticky lg:top-0 lg:aspect-auto lg:h-[min(52rem,calc(100svh-5.5rem))]">
              <Shoe3D key={item.slug} src={cutout(item.slug)} alt={`${item.name}, ${item.color}, vista di lato`} sizes="(min-width:1024px) 58vw, 100vw" imageClassName="object-contain p-[7%] pt-2 pb-[13%] lg:p-[11%] lg:pt-[5%]" />
              <p className="shoe3d-hint pointer-events-none absolute inset-x-0 bottom-3 text-center text-note font-semibold lg:bottom-6">Trascina la scarpa per girarla</p>
            </div>
          </div>
          <div className="gutter py-7 lg:px-[clamp(2rem,4vw,4.5rem)] lg:py-12">
            <h1 className="title mb-3 text-[clamp(1.75rem,3vw,2.75rem)]">{item.name}</h1>
            <BuyBox item={{ slug: item.slug, name: item.name, color: item.color, priceCents: item.priceCents, previousPriceCents: item.previousPriceCents, sizes: item.sizes, swatches: item.swatches }} />
          </div>
        </div>

        <section aria-label="Descrizione" className="gutter grid gap-10 py-[clamp(3.5rem,8vw,7rem)] lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div className="grid content-start gap-6">
            <p className="title max-w-[24ch] text-[clamp(1.6rem,3.4vw,3.1rem)] !leading-[1.1]">{lead?.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? lead}</p>
            <div className="prose-w grid gap-4 text-[1.15rem]">
              <p>{lead?.replace(/^.+?[.!?](?=\s|$)\s*/, "")}</p>
              {rest.map((p) => <p key={p}>{p}</p>)}
            </div>
            <ul className="mt-2 max-w-[62ch] divide-y divide-line border-y border-line">{item.details.map((d) => <li key={d} className="py-3 first-letter:uppercase">{d}</li>)}</ul>
          </div>
          <figure>
            <Image src={item.image} alt={`${item.name}, ${item.color}, su sfondo neutro`} width={1024} height={1024} sizes="(min-width:1024px) 40vw, 100vw" className="h-auto w-full" />
          </figure>
        </section>

        {related.length > 0 && (
          <section className="gutter pb-24">
            <h2 className="title mb-6 text-[clamp(1.6rem,3.4vw,3.1rem)]">Altri modelli: {CATEGORIES[item.category].toLowerCase()}</h2>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-4 lg:grid-cols-4">{related.slice(start, start + 4).map((i) => <li key={i.slug}><ProductCard item={i} /></li>)}</ul>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

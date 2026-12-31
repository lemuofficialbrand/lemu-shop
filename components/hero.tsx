"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Shoe3D } from "./shoe-3d";
import { cutout, fieldFor } from "@/lib/fields";
import { money } from "@/lib/money";

export type HeroShoe = { slug: string; name: string; color: string; priceCents: number };

/** Un campo, un titolo, una scarpa enorme. Cambiando scarpa cambia tutto il campo. */
export function Hero({ shoes, header }: { shoes: HeroShoe[]; header: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const shoe = shoes[index]!;
  return (
    <section data-field={fieldFor(shoe.color)} className="relative overflow-hidden">
      {header}
      <div className="gutter relative grid pb-6 lg:min-h-[min(46rem,calc(100svh-5.5rem))] lg:grid-rows-[1fr_auto] lg:pb-10">
        <h1 className="display extrude relative z-10 w-fit pt-6 text-[clamp(3.1rem,12.6vw,8rem)] uppercase lg:pt-8 lg:text-[clamp(3.9rem,6.5vw,10rem)]">
          Comode.<br /><span className="text-(--accent) transition-colors duration-400">Eleganti.</span>
        </h1>

        <div className="relative -mt-[1.5vw] ml-auto aspect-[1.14] w-[94%] sm:w-[72%] lg:absolute lg:bottom-6 lg:right-[2%] lg:mt-0 lg:h-[82%] lg:w-auto lg:max-w-[50vw]">
          <Shoe3D key={shoe.slug} src={cutout(shoe.slug)} alt={`${shoe.name}, ${shoe.color}`} sizes="(min-width:1024px) 55vw, 96vw" align="bottom" imageClassName="object-contain object-bottom" />
        </div>

        <div className="relative z-10 mt-5 grid gap-5 lg:mt-0 lg:max-w-[25rem]">
          <p className="text-[1.2rem] leading-snug">Una scarpa elegante deve essere anche comoda. Le controlliamo e le prepariamo noi, nel nostro magazzino in Italia.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/scarpe" className="btn">Scopri le scarpe</Link>
            <Link href={`/prodotti/${shoe.slug}`} className="link min-h-11 content-center font-semibold">Questa costa {money(shoe.priceCents)}</Link>
          </div>
          <div role="group" aria-label="Cambia scarpa" className="flex gap-2">
            {shoes.map((s, i) => (
              <button key={s.slug} type="button" aria-pressed={i === index} aria-label={`${s.name}, ${s.color}`} onClick={() => setIndex(i)}
                className="relative size-16 rounded-full bg-(--soft) transition-transform duration-160 ease-out active:scale-[.97] aria-pressed:ring-2 aria-pressed:ring-current">
                <Image src={cutout(s.slug)} alt="" fill sizes="64px" className="object-contain p-2.5" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

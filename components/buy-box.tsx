"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/lib/catalog";
import { MAX_PER_VARIANT, RETURN_DAYS, SHIPPING, SHOW_PREVIOUS_PRICE, standardShippingCents } from "@/lib/config";
import { money } from "@/lib/money";
import { cart } from "./cart-store";
import { MEASURE, SizeTable } from "./size-table";

type Props = { item: Pick<Item, "slug" | "name" | "color" | "priceCents" | "previousPriceCents" | "sizes" | "swatches"> };
const KEEP = "lemu-size";

export function BuyBox({ item }: Props) {
  const [size, setSize] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const [bar, setBar] = useState(false);
  const cta = useRef<HTMLButtonElement>(null);
  const group = useRef<HTMLFieldSetElement>(null);
  const guide = useRef<HTMLDialogElement>(null);
  const chosen = item.sizes.find((s) => s.size === size);
  const soldOut = item.sizes.every((s) => s.available < 1);

  // Cambiando colore la taglia scelta resta.
  useEffect(() => {
    const kept = sessionStorage.getItem(KEEP);
    sessionStorage.removeItem(KEEP);
    if (kept && item.sizes.some((s) => s.size === kept && s.available > 0)) setSize(kept);
  }, [item.slug, item.sizes]);

  useEffect(() => {
    const el = cta.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBar(!!e && !e.isIntersecting), { rootMargin: "0px 0px 99999px 0px" }); // sotto lo schermo conta come visibile
    io.observe(el);
    return () => io.disconnect();
  }, []);

  function add() {
    if (!chosen) {
      setMissing(true);
      group.current?.querySelector<HTMLInputElement>("input:not(:disabled)")?.focus();
      group.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    cart.add({ variantId: chosen.variantId, slug: item.slug, name: item.name, color: item.color, size: chosen.size, priceCents: item.priceCents, max: Math.min(chosen.available, MAX_PER_VARIANT) });
  }

  const shipping = standardShippingCents(item.priceCents);
  const label = soldOut ? "Esaurito" : "Aggiungi al carrello";

  return (
    <div className="grid gap-6">
      <p className="text-2xl font-semibold tabular-nums">
        {money(item.priceCents)}
        {SHOW_PREVIOUS_PRICE && item.previousPriceCents && <s className="ml-3 text-lg font-normal text-muted"><span className="sr-only">Prezzo più basso degli ultimi 30 giorni: </span>{money(item.previousPriceCents)}</s>}
      </p>

      <div>
        <p className="mb-2">Colore: <strong>{item.color}</strong></p>
        {item.swatches.length > 1 && (
          <ul className="flex gap-2">
            {item.swatches.map((s) => (
              <li key={s.slug}>
                <Link href={`/prodotti/${s.slug}`} replace scroll={false} aria-label={s.name} aria-current={s.slug === item.slug ? "true" : undefined} onClick={() => size && sessionStorage.setItem(KEEP, size)}
                  className="grid size-12 place-items-center rounded-full border-2 border-transparent transition-transform duration-160 ease-out active:scale-[.97] aria-[current]:border-ink">
                  <span className="size-9 rounded-full border border-ink/25" style={{ background: s.hex }} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <fieldset ref={group} className="min-w-0" aria-describedby={missing ? "size-error" : undefined}>
        <legend className="float-left py-2.5">Taglia{chosen && <>: <strong>{chosen.size}</strong></>}</legend>
        <button type="button" onClick={() => guide.current?.showModal()} className="link float-right min-h-11">Guida taglie</button>
        <div className="clear-both grid grid-cols-3 gap-2 pt-1 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
          {item.sizes.map((s) => (
            <label key={s.size} className={`relative grid min-h-13 place-items-center rounded-full border text-lg font-semibold transition-[background-color,color,transform] duration-160 ease-out has-focus-visible:outline-3 has-focus-visible:outline-offset-3 ${s.available < 1 ? "cursor-not-allowed border-line text-muted line-through" : "active:scale-[.97] has-checked:bg-ink has-checked:text-paper"} ${missing && s.available ? "border-error" : s.available ? "border-ink/50" : ""}`}>
              <input type="radio" name="size" value={s.size} checked={size === s.size} disabled={s.available < 1} onChange={() => { setSize(s.size); setMissing(false); }} className="absolute inset-0 size-full cursor-[inherit] opacity-0" aria-label={s.available < 1 ? `${s.size}, esaurita` : s.size} />
              {s.size}
            </label>
          ))}
        </div>
        <p className="mt-2 min-h-6 text-note" aria-live="polite">
          {missing ? <span id="size-error" className="font-semibold text-error">Scegli la taglia per continuare.</span>
            : chosen && chosen.available <= 2 ? <span className="font-semibold text-vino">{chosen.available === 1 ? "Ultimo paio" : "Ultime 2 paia"} in taglia {chosen.size}.</span> : null}
        </p>
      </fieldset>

      <button ref={cta} type="button" onClick={add} disabled={soldOut} className="btn w-full min-h-15 text-lg disabled:opacity-50" data-testid="add-to-cart">{label}</button>

      <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-2 border-y border-line py-5" data-testid="conditions">
        <dt className="font-semibold">Standard</dt><dd><strong>{shipping ? money(shipping) : "Gratuita"}</strong>, in {SHIPPING.standard.minDays}-{SHIPPING.standard.maxDays} giorni lavorativi</dd>
        <dt className="font-semibold">Express</dt><dd><strong>{money(SHIPPING.express.cents)}</strong>, in {SHIPPING.express.minDays}-{SHIPPING.express.maxDays} giorni lavorativi</dd>
        <dt className="font-semibold">Resi e cambi</dt><dd><strong>{RETURN_DAYS} giorni</strong>, spedizione di ritorno a tuo carico</dd>
      </dl>

      <div className="buybar fixed inset-x-0 bottom-0 z-30 flex items-center gap-4 border-t border-line bg-paper px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden" data-show={bar}>
        <p className="min-w-0 leading-tight"><strong className="tabular-nums">{money(item.priceCents)}</strong><br /><span className="text-note text-muted">{chosen ? `Taglia ${chosen.size}` : "Scegli la taglia"}</span></p>
        <button type="button" onClick={add} disabled={soldOut} className="btn min-w-0 flex-1 px-4 disabled:opacity-50">{label}</button>
      </div>

      <dialog ref={guide} className="modal m-auto w-[min(34rem,calc(100%-2rem))] max-h-[88dvh] overflow-y-auto p-6 sm:p-8" aria-labelledby="guide-title" onClick={(e) => e.target === e.currentTarget && guide.current?.close()}>
        <div className="mb-4 flex items-center justify-between"><h2 id="guide-title" className="title text-2xl">Guida taglie</h2><button type="button" className="pill -mr-3" onClick={() => guide.current?.close()}>Chiudi</button></div>
        <SizeTable />
        <ol className="mt-5 grid list-decimal gap-1.5 pl-5 text-note">{MEASURE.map((m) => <li key={m}>{m}</li>)}</ol>
      </dialog>
    </div>
  );
}

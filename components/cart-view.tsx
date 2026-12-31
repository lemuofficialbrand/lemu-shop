"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { RETURN_DAYS, SHIPPING, standardShippingCents } from "@/lib/config";
import { cutout, fieldFor } from "@/lib/fields";
import { money } from "@/lib/money";
import { cart, subtotal, useCart } from "./cart-store";

export function CartView({ active, onNavigate }: { active: boolean; onNavigate?: () => void }) {
  const { lines, ready } = useCart();
  const [status, setStatus] = useState<"idle" | "loading">("idle");
  const [notice, setNotice] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  useEffect(() => {
    if (!active || !ready) return;
    cart.refresh().then((text) => text && setNotice({ tone: "info", text }), () => {});
  }, [active, ready]);

  // Tornando indietro da Stripe il browser può mostrare la pagina com'era: riattiva il bottone.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => { if (e.persisted) setStatus("idle"); };
    addEventListener("pageshow", reset);
    return () => removeEventListener("pageshow", reset);
  }, []);

  async function checkout() {
    setStatus("loading");
    setNotice(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity })), subtotalCents: subtotal(lines) }),
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string; code?: string };
      if (res.ok && data.url) { window.location.assign(data.url); return; }
      const detail = data.code ? await cart.refresh().catch(() => null) : null;
      setNotice({ tone: "error", text: detail ?? data.error ?? "Qualcosa non ha funzionato. Riprova tra poco." });
    } catch {
      setNotice({ tone: "error", text: "Sembra che tu sia offline. Controlla la connessione e riprova." });
    }
    setStatus("idle");
  }

  const total = subtotal(lines);
  const shipping = standardShippingCents(total);
  const message = notice && <p role={notice.tone === "error" ? "alert" : "status"} className={`border-l-4 px-4 py-3 text-note ${notice.tone === "error" ? "border-error text-error" : "border-vino"}`}>{notice.text}</p>;

  if (!ready) return <p className="py-10 text-muted">Carico il carrello…</p>;
  if (!lines.length) return (
    <div className="flex flex-col items-start gap-5 py-10">
      {message}
      <p className="title text-3xl">Il carrello è vuoto.</p>
      <Link href="/scarpe" onClick={onNavigate} className="btn">Guarda le scarpe</Link>
    </div>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto overscroll-contain" data-testid="cart-lines">
        {lines.map((l) => (
          <li key={l.variantId} className="grid grid-cols-[92px_1fr] gap-4 py-5">
            <Link href={`/prodotti/${l.slug}`} onClick={onNavigate} data-field={fieldFor(l.color)} className="relative block aspect-square" tabIndex={-1} aria-hidden>
              <Image src={cutout(l.slug)} alt="" fill sizes="92px" className="object-contain p-2.5" />
            </Link>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/prodotti/${l.slug}`} onClick={onNavigate} className="font-semibold leading-snug">{l.name}</Link>
                <span className="font-semibold tabular-nums">{money(l.priceCents * l.quantity)}</span>
              </div>
              <p className="text-note text-muted">{l.color}, taglia {l.size}</p>
              <div className="mt-1 flex items-center justify-between">
                <div className="flex items-center rounded-full border border-ink/50" role="group" aria-label={`Quantità di ${l.name}`}>
                  <button type="button" className="grid size-11 place-items-center rounded-full text-xl disabled:opacity-35" onClick={() => cart.setQuantity(l.variantId, l.quantity - 1)} disabled={l.quantity <= 1} aria-label="Diminuisci">−</button>
                  <span className="min-w-6 text-center tabular-nums" aria-live="polite" data-testid="quantity">{l.quantity}</span>
                  <button type="button" className="grid size-11 place-items-center rounded-full text-xl disabled:opacity-35" onClick={() => cart.setQuantity(l.variantId, l.quantity + 1)} disabled={l.quantity >= l.max} aria-label="Aumenta">+</button>
                </div>
                <button type="button" className="link min-h-11 px-2 text-note" onClick={() => cart.setQuantity(l.variantId, 0)} aria-label={`Rimuovi ${l.name}, taglia ${l.size}`}>Rimuovi</button>
              </div>
              {l.quantity >= l.max && <p className="text-note text-muted">Hai preso {l.max === 1 ? "l'ultimo paio" : "il massimo disponibile"}.</p>}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-3 border-t-2 border-ink pt-4">
        {message}
        <dl className="grid grid-cols-[1fr_auto] gap-y-1">
          <dt>Spedizione Standard</dt><dd className="text-right">{shipping ? money(shipping) : "Gratuita"}</dd>
          <dt className="text-lg font-bold">Totale, IVA inclusa</dt><dd className="text-right text-lg font-bold tabular-nums" data-testid="cart-total">{money(total + shipping)}</dd>
        </dl>
        <button type="button" onClick={checkout} disabled={status === "loading"} aria-busy={status === "loading"} className="btn w-full" data-testid="checkout">
          {status === "loading" ? <><span className="spin" aria-hidden />Apro il pagamento…</> : "Vai al pagamento"}
        </button>
        <p className="text-note text-muted">Express {money(SHIPPING.express.cents)}, la scegli al pagamento. {RETURN_DAYS} giorni per reso o cambio, con spedizione di ritorno a tuo carico.</p>
      </div>
    </div>
  );
}

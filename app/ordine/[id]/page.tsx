import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { OrderEffects } from "@/components/order-effects";
import { CONTACT, SHIPPING } from "@/lib/config";
import { db } from "@/lib/db";
import { orderItems, orders } from "@/lib/db/schema";
import { fieldFor } from "@/lib/fields";
import { money } from "@/lib/money";

export const metadata: Metadata = { title: "Il tuo ordine", robots: { index: false }, referrer: "no-referrer" };
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ session_id?: string | string[] }> };

/** L'ordine si apre solo con l'id della sessione Stripe, che conosce soltanto chi ha pagato. */
export default async function OrderPage({ params, searchParams }: Props) {
  const id = z.uuid().safeParse((await params).id);
  const session = z.string().min(8).safeParse((await searchParams).session_id);
  if (!id.success || !session.success) notFound();
  const [order] = await db.select().from(orders).where(and(eq(orders.id, id.data), eq(orders.stripeSessionId, session.data)));
  if (!order) notFound();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const waiting = order.status === "pending";
  const done = order.status === "paid" || order.status === "shipped";
  const m = order.shippingMethod === "express" ? SHIPPING.express : SHIPPING.standard;
  return (
    <>
      {(done || waiting || order.status === "processing") && <OrderEffects orderId={order.id} waiting={waiting} />}
      <Header field="vino" />
      <main id="contenuto">
        <div data-field="vino" className="gutter pb-10 pt-6 lg:pt-10">
          <h1 className="display text-[clamp(2.1rem,7vw,6.5rem)] uppercase">{done ? "Grazie, ci siamo." : waiting ? "Un attimo…" : order.status === "processing" ? "Quasi fatto." : order.status === "refunded" ? "Rimborsato." : "Non completato."}</h1>
          <p role="status" className="prose-w mt-5 text-[1.2rem]">
            {done ? `Ordine #${order.number} confermato. La conferma arriva a ${order.email}. Consegna in ${m.minDays}-${m.maxDays} giorni lavorativi dalla partenza.`
              : waiting ? `Stiamo confermando il pagamento dell'ordine #${order.number}. La pagina si aggiorna da sola.`
              : order.status === "processing" ? `L'ordine #${order.number} è registrato. Lo prepariamo appena arriva il pagamento.`
              : order.status === "refunded" ? `L'ordine #${order.number} è stato rimborsato.`
              : `Il pagamento dell'ordine #${order.number} non è andato a buon fine. Se vedi un addebito scrivi a ${CONTACT.email}.`}
          </p>
        </div>
        <div className="gutter max-w-[calc(46rem+2*var(--gutter))] py-10">
          <ul className="divide-y divide-line">
            {items.map((i) => (
              <li key={i.id} className="grid grid-cols-[92px_1fr_auto] gap-4 py-4">
                <div data-field={fieldFor(i.color)} className="relative aspect-square"><Image src={i.image.replace("/foto/", "/cutouts/").replace(".jpg", ".webp")} alt="" fill sizes="92px" className="object-contain p-2.5" /></div>
                <p><strong className="font-semibold">{i.name}</strong><br /><span className="text-note text-muted">{i.color}, taglia {i.size}, quantità {i.quantity}</span></p>
                <p className="font-semibold tabular-nums">{money(i.unitCents * i.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 border-t-2 border-ink pt-4">
            {order.shippingCents !== null && <><dt>Spedizione</dt><dd className="text-right">{order.shippingCents ? money(order.shippingCents) : "Gratuita"}</dd></>}
            <dt className="text-lg font-bold">Totale, IVA inclusa</dt><dd className="text-right text-lg font-bold">{money(order.totalCents ?? order.subtotalCents)}</dd>
          </dl>
        </div>
      </main>
      <Footer />
    </>
  );
}

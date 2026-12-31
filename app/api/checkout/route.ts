import { eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { CATALOG_TAG } from "@/lib/catalog";
import { MAX_PER_VARIANT, SHIPPING, siteUrl, standardShippingCents } from "@/lib/config";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { abandonOrder, PENDING_COOKIE, releaseOrder, reserveOrder, StockError } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

const Body = z.object({
  items: z.array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(MAX_PER_VARIANT) })).min(1).max(20),
  /** Totale visto dal cliente: se nel frattempo il prezzo è cambiato lo avvisiamo invece di addebitare altro. */
  subtotalCents: z.number().int().positive(),
});

export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Il carrello non è valido. Ricarica la pagina e riprova." }, { status: 400 });

  const jar = await cookies();
  const previous = z.uuid().safeParse(jar.get(PENDING_COOKIE)?.value);

  let orderId: string | undefined;
  try {
    if (previous.success) await abandonOrder(previous.data);
    const { order, items } = await reserveOrder(body.data.items);
    orderId = order.id;
    if (order.subtotalCents !== body.data.subtotalCents) {
      await releaseOrder(order.id, "failed");
      return Response.json({ code: "price_changed", error: "Un prezzo è cambiato. Abbiamo aggiornato il carrello: controlla il totale e riprova." }, { status: 409 });
    }

    const base = siteUrl();
    const option = (method: "standard" | "express", cents: number) => ({
      shipping_rate_data: {
        type: "fixed_amount" as const, display_name: SHIPPING[method].label, metadata: { method }, tax_behavior: "inclusive" as const,
        fixed_amount: { amount: cents, currency: "eur" },
        delivery_estimate: { minimum: { unit: "business_day" as const, value: SHIPPING[method].minDays }, maximum: { unit: "business_day" as const, value: SHIPPING[method].maxDays } },
      },
    });
    const session = await stripe().checkout.sessions.create({
      mode: "payment", locale: "it", client_reference_id: order.id,
      metadata: { order_id: order.id }, payment_intent_data: { metadata: { order_id: order.id, order_number: String(order.number) } },
      line_items: items.map((i) => ({
        quantity: i.quantity,
        price_data: {
          currency: "eur", unit_amount: i.unitCents, tax_behavior: "inclusive" as const,
          product_data: { name: i.name, description: `${i.color}, taglia ${i.size}`, images: base.startsWith("https://") ? [base + i.image] : undefined },
        },
      })),
      shipping_address_collection: { allowed_countries: ["IT"] },
      phone_number_collection: { enabled: true },
      shipping_options: [option("standard", standardShippingCents(order.subtotalCents)), option("express", SHIPPING.express.cents)],
      expires_at: Math.floor(order.expiresAt.getTime() / 1000),
      success_url: `${base}/ordine/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/carrello?annullato=1`,
    }, { idempotencyKey: `checkout-${order.id}` });
    if (!session.url) throw new Error("Stripe non ha restituito l'indirizzo di pagamento");

    await db.update(orders).set({ stripeSessionId: session.id }).where(eq(orders.id, order.id));
    jar.set(PENDING_COOKIE, order.id, { httpOnly: true, sameSite: "lax", secure: base.startsWith("https://"), maxAge: 3600, path: "/api" });
    return Response.json({ url: session.url });
  } catch (e) {
    if (e instanceof StockError) return Response.json({ code: "stock", error: "Qualche taglia non è più disponibile nella quantità scelta. Abbiamo aggiornato il carrello.", problems: e.problems }, { status: 409 });
    console.error("checkout", e instanceof Error ? e.message : e);
    if (orderId) await releaseOrder(orderId, "failed").catch(() => {});
    return Response.json({ error: "Non riusciamo ad aprire il pagamento. Non ti è stato addebitato nulla: riprova tra poco." }, { status: 502 });
  } finally {
    revalidateTag(CATALOG_TAG, { expire: 0 });
  }
}

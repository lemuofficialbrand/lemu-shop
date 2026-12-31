import { and, asc, eq, inArray, lt, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { MAX_PER_VARIANT, RESERVATION_MINUTES } from "./config";
import { db, type Tx } from "./db";
import { emails, inventoryMovements, orderItems, orders, productColors, products, stripeEvents, variants, type EmailKind } from "./db/schema";
import { stripe } from "./stripe";

export type CartInput = { variantId: number; quantity: number }[];
export type StockProblem = { variantId: number; available: number };

export class StockError extends Error {
  constructor(public problems: StockProblem[]) { super("Scorte insufficienti"); }
}

/** Crea l'ordine e blocca i pezzi nella stessa transazione: due clienti non possono prendere l'ultimo paio. */
export async function reserveOrder(cart: CartInput) {
  const wanted = new Map<number, number>();
  for (const { variantId, quantity } of cart) wanted.set(variantId, (wanted.get(variantId) ?? 0) + quantity);

  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: variants.id, size: variants.size, stock: variants.stock, reserved: variants.reserved, color: productColors.name, image: productColors.image, price: productColors.priceCents, name: products.name })
      .from(variants)
      .innerJoin(productColors, eq(variants.colorId, productColors.id))
      .innerJoin(products, eq(productColors.productId, products.id))
      .where(inArray(variants.id, [...wanted.keys()]))
      .orderBy(asc(variants.id)) // stesso ordine per tutti: niente deadlock
      .for("update", { of: variants });

    const problems: StockProblem[] = [];
    for (const [id, qty] of wanted) {
      const row = rows.find((r) => r.id === id);
      const available = row ? Math.min(row.stock - row.reserved, MAX_PER_VARIANT) : 0;
      if (qty > available) problems.push({ variantId: id, available });
    }
    if (problems.length) throw new StockError(problems);

    const items = rows.map((r) => ({ variantId: r.id, name: r.name, color: r.color, size: r.size, image: r.image, unitCents: r.price, quantity: wanted.get(r.id)! }));
    const [order] = await tx.insert(orders).values({
      subtotalCents: items.reduce((sum, i) => sum + i.unitCents * i.quantity, 0),
      expiresAt: new Date(Date.now() + RESERVATION_MINUTES * 60_000),
    }).returning();
    if (!order) throw new Error("Ordine non creato");
    await tx.insert(orderItems).values(items.map((i) => ({ ...i, orderId: order.id })));
    for (const i of items) {
      await tx.update(variants).set({ reserved: sql`${variants.reserved} + ${i.quantity}` }).where(eq(variants.id, i.variantId));
      await tx.insert(inventoryMovements).values({ variantId: i.variantId, orderId: order.id, kind: "reserve", quantity: i.quantity });
    }
    return { order, items };
  });
}

/** Libera i pezzi di un ordine non pagato. Ripeterla non ha effetto. */
export async function releaseOrder(orderId: string, status: "expired" | "failed", tx?: Tx): Promise<boolean> {
  if (!tx) return db.transaction((t) => releaseOrder(orderId, status, t));
  const [order] = await tx.update(orders).set({ status })
    .where(and(eq(orders.id, orderId), inArray(orders.status, ["pending", "processing"]))).returning({ id: orders.id });
  if (!order) return false;
  for (const i of await itemsForUpdate(tx, orderId)) {
    await tx.update(variants).set({ reserved: sql`${variants.reserved} - ${i.quantity}` }).where(eq(variants.id, i.variantId));
    await tx.insert(inventoryMovements).values({ variantId: i.variantId, orderId, kind: "release", quantity: i.quantity });
  }
  return true;
}

async function itemsForUpdate(tx: Tx, orderId: string) {
  const items = await tx.select({ variantId: orderItems.variantId, quantity: orderItems.quantity }).from(orderItems)
    .where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.variantId));
  return items.filter((i): i is { variantId: number; quantity: number } => i.variantId !== null);
}

/** Applica lo stato di una sessione Stripe all'ordine. Usata dal webhook e dal controllo periodico. */
export async function applySession(tx: Tx, session: Stripe.Checkout.Session) {
  const orderId = session.metadata?.order_id;
  if (!orderId) return;
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
  if (!order) throw new Error(`Ordine ${orderId} non trovato`);

  const ship = session.collected_information?.shipping_details;
  const rate = session.shipping_cost?.shipping_rate;
  const customer = {
    email: session.customer_details?.email ?? null,
    phone: session.customer_details?.phone ?? null,
    address: ship ? { name: ship.name, line1: ship.address.line1, line2: ship.address.line2, postalCode: ship.address.postal_code, city: ship.address.city, state: ship.address.state, country: ship.address.country } : null,
    shippingCents: session.shipping_cost?.amount_total ?? 0,
    shippingMethod: (typeof rate === "object" && rate?.metadata?.method) || ((session.shipping_cost?.amount_total ?? 0) > 0 ? "express" : "standard"),
    totalCents: session.amount_total,
    stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null,
  };

  if (session.payment_status !== "paid") {
    // Bonifici e simili: l'ordine c'è, i soldi arrivano dopo. I pezzi restano bloccati.
    if (order.status === "pending") await tx.update(orders).set({ ...customer, status: "processing" }).where(eq(orders.id, orderId));
    return;
  }
  if (["paid", "shipped", "refunded"].includes(order.status)) return;

  const wasReleased = order.status === "expired" || order.status === "failed";
  let short = false;
  for (const i of await itemsForUpdate(tx, orderId)) {
    const [row] = await tx.update(variants).set(wasReleased
      ? { stock: sql`${variants.stock} - ${i.quantity}` }
      : { stock: sql`${variants.stock} - ${i.quantity}`, reserved: sql`${variants.reserved} - ${i.quantity}` })
      .where(and(eq(variants.id, i.variantId), wasReleased ? sql`${variants.stock} - ${variants.reserved} >= ${i.quantity}` : undefined))
      .returning({ id: variants.id });
    if (row) await tx.insert(inventoryMovements).values({ variantId: i.variantId, orderId, kind: "sale", quantity: i.quantity });
    else short = true;
  }
  await tx.update(orders).set({ ...customer, status: "paid", paidAt: new Date(), needsReview: short ? 1 : 0 }).where(eq(orders.id, orderId));
  if (customer.email) await queueEmail(tx, orderId, "order_confirmed", customer.email);
  if (process.env.MERCHANT_EMAIL) await queueEmail(tx, orderId, "merchant_new_order", process.env.MERCHANT_EMAIL);
}

export const queueEmail = (tx: Tx, orderId: string, kind: EmailKind, recipient: string) =>
  tx.insert(emails).values({ orderId, kind, recipient }).onConflictDoNothing();

/** Elabora un evento Stripe una sola volta. Se qualcosa fallisce la transazione si annulla e Stripe riprova. */
export async function handleStripeEvent(event: Stripe.Event) {
  await db.transaction(async (tx) => {
    const [fresh] = await tx.insert(stripeEvents).values({ id: event.id, type: event.type }).onConflictDoNothing().returning();
    if (!fresh) return;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        return applySession(tx, event.data.object);
      case "checkout.session.async_payment_failed":
      case "checkout.session.expired": {
        const id = event.data.object.metadata?.order_id;
        if (id) await releaseOrder(id, event.type === "checkout.session.expired" ? "expired" : "failed", tx);
        return;
      }
      case "charge.refunded": {
        const { payment_intent: pi, refunded } = event.data.object;
        const id = typeof pi === "string" ? pi : pi?.id;
        // Solo rimborsi totali. La merce torna a scaffale a mano, quando il reso è arrivato e controllato.
        if (id && refunded) await tx.update(orders).set({ status: "refunded" }).where(eq(orders.stripePaymentIntentId, id));
      }
    }
  });
}

/** Cookie che collega il browser al suo pagamento aperto. */
export const PENDING_COOKIE = "lemu_pending_order";

/** Pezzi bloccati dal pagamento aperto di questo stesso cliente: per lui sono ancora disponibili. */
export async function ownReservations(orderId: string) {
  const rows = await db.select({ variantId: orderItems.variantId, quantity: orderItems.quantity }).from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId)).where(and(eq(orders.id, orderId), eq(orders.status, "pending")));
  return new Map(rows.map((r) => [r.variantId, r.quantity]));
}

/** Il cliente è tornato indietro da Stripe: chiude la vecchia sessione e libera i suoi pezzi. */
export async function abandonOrder(orderId: string) {
  const [order] = await db.select().from(orders).where(and(eq(orders.id, orderId), eq(orders.status, "pending")));
  if (!order?.stripeSessionId) return;
  try {
    await stripe().checkout.sessions.expire(order.stripeSessionId);
  } catch {
    return; // già pagata o già scaduta: decide il webhook
  }
  await releaseOrder(orderId, "expired");
}

/** Rete di sicurezza se un webhook si perde: chiede a Stripe com'è andata e allinea l'ordine. */
export async function reconcileStaleOrders() {
  const stale = await db.select().from(orders)
    .where(and(eq(orders.status, "pending"), lt(orders.expiresAt, new Date(Date.now() - 5 * 60_000)))).limit(50);
  for (const order of stale) {
    if (!order.stripeSessionId) { await releaseOrder(order.id, "failed"); continue; }
    const session = await stripe().checkout.sessions.retrieve(order.stripeSessionId);
    if (session.status === "complete") await db.transaction((tx) => applySession(tx, session));
    else if (session.status === "expired") await releaseOrder(order.id, "expired");
  }
  return stale.length;
}

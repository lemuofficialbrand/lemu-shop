import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

/** Tutti gli importi sono in centesimi di euro, IVA inclusa. */
const at = (name: string) => timestamp(name, { withTimezone: true });

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  position: integer("position").notNull().default(0),
});

/** Un colore è una scheda a sé: ha foto, prezzo, testo e indirizzo propri. */
export const productColors = pgTable("product_colors", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  hex: text("hex").notNull(),
  image: text("image").notNull(),
  description: jsonb("description").$type<string[]>().notNull(),
  details: jsonb("details").$type<string[]>().notNull(),
  priceCents: integer("price_cents").notNull(),
  previousPriceCents: integer("previous_price_cents"),
  position: integer("position").notNull().default(0),
}, (t) => [index("product_colors_product_idx").on(t.productId), check("price_positive", sql`${t.priceCents} > 0`)]);

/** stock = pezzi in magazzino; reserved = pezzi bloccati da checkout aperti. Vendibili = stock - reserved. */
export const variants = pgTable("variants", {
  id: serial("id").primaryKey(),
  colorId: integer("color_id").notNull().references(() => productColors.id, { onDelete: "cascade" }),
  size: text("size").notNull(),
  stock: integer("stock").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),
}, (t) => [
  unique("variants_color_size").on(t.colorId, t.size),
  check("reserved_within_stock", sql`${t.reserved} >= 0 and ${t.stock} >= ${t.reserved}`),
]);

export const orderStatus = pgEnum("order_status", ["pending", "processing", "paid", "shipped", "expired", "failed", "refunded"]);

export type Address = { name?: string | null; line1?: string | null; line2?: string | null; postalCode?: string | null; city?: string | null; state?: string | null; country?: string | null };

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: serial("number").notNull().unique(),
  status: orderStatus("status").notNull().default("pending"),
  email: text("email"),
  phone: text("phone"),
  address: jsonb("address").$type<Address>(),
  shippingMethod: text("shipping_method"),
  subtotalCents: integer("subtotal_cents").notNull(),
  shippingCents: integer("shipping_cents"),
  totalCents: integer("total_cents"),
  stripeSessionId: text("stripe_session_id").unique(),
  stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
  /** true se è stato pagato dopo che la merce era già stata liberata: va controllato a mano. */
  needsReview: integer("needs_review").notNull().default(0),
  tracking: text("tracking"),
  createdAt: at("created_at").notNull().defaultNow(),
  expiresAt: at("expires_at").notNull(),
  paidAt: at("paid_at"),
}, (t) => [index("orders_status_idx").on(t.status, t.expiresAt)]);

/** Fotografia di ciò che è stato comprato: non cambia se il catalogo cambia. */
export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  variantId: integer("variant_id").references(() => variants.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  color: text("color").notNull(),
  size: text("size").notNull(),
  image: text("image").notNull(),
  unitCents: integer("unit_cents").notNull(),
  quantity: integer("quantity").notNull(),
}, (t) => [index("order_items_order_idx").on(t.orderId), check("quantity_positive", sql`${t.quantity} > 0`)]);

export const inventoryMovements = pgTable("inventory_movements", {
  id: serial("id").primaryKey(),
  variantId: integer("variant_id").notNull().references(() => variants.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
  kind: text("kind").$type<"reserve" | "release" | "sale">().notNull(),
  quantity: integer("quantity").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});

/** Eventi Stripe già elaborati: Stripe può inviarli più di una volta. */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
});

export const emails = pgTable("emails", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  kind: text("kind").$type<EmailKind>().notNull(),
  recipient: text("recipient").notNull(),
  status: text("status").$type<"queued" | "sent">().notNull().default("queued"),
  attempts: integer("attempts").notNull().default(0),
  lastError: text("last_error"),
  createdAt: at("created_at").notNull().defaultNow(),
  sentAt: at("sent_at"),
}, (t) => [unique("emails_order_kind").on(t.orderId, t.kind)]);

export type EmailKind = "order_confirmed" | "merchant_new_order" | "order_shipped";
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;

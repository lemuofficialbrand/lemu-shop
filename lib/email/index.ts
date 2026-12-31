import { and, asc, eq, lt } from "drizzle-orm";
import { db } from "../db";
import { emails, orderItems, orders } from "../db/schema";
import { render } from "./templates";

/** Invia le email in coda con Resend. Senza RESEND_API_KEY restano in coda, nessuna va persa. */
export async function sendQueuedEmails() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return 0;
  const queue = await db.select().from(emails).where(and(eq(emails.status, "queued"), lt(emails.attempts, 8))).orderBy(asc(emails.id)).limit(20);
  let sent = 0;
  for (const mail of queue) {
    try {
      const [order] = await db.select().from(orders).where(eq(orders.id, mail.orderId));
      if (!order) continue;
      const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        // La chiave di idempotenza evita doppioni se due invii partono insieme.
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `lemu-email-${mail.id}` },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: mail.recipient, reply_to: process.env.MERCHANT_EMAIL || undefined, ...render(mail.kind, order, items) }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);
      await db.update(emails).set({ status: "sent", sentAt: new Date(), attempts: mail.attempts + 1, lastError: null }).where(eq(emails.id, mail.id));
      sent++;
    } catch (e) {
      await db.update(emails).set({ attempts: mail.attempts + 1, lastError: String(e) }).where(eq(emails.id, mail.id));
    }
  }
  return sent;
}

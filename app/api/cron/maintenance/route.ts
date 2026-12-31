import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog";
import { sendQueuedEmails } from "@/lib/email";
import { reconcileStaleOrders } from "@/lib/orders";

/** Da chiamare ogni 10-15 minuti: recupera webhook persi e ritenta le email. */
export async function GET(req: Request) {
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ""}`);
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  if (!process.env.CRON_SECRET || got.length !== expected.length || !timingSafeEqual(got, expected)) return new Response(null, { status: 401 });
  const reconciled = await reconcileStaleOrders();
  if (reconciled) revalidateTag(CATALOG_TAG, { expire: 0 });
  return Response.json({ reconciled, emailsSent: await sendQueuedEmails() });
}

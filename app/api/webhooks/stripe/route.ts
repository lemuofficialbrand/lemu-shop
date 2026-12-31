import { revalidateTag } from "next/cache";
import { after } from "next/server";
import type Stripe from "stripe";
import { CATALOG_TAG } from "@/lib/catalog";
import { sendQueuedEmails } from "@/lib/email";
import { handleStripeEvent } from "@/lib/orders";
import { stripe } from "@/lib/stripe";

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook non configurato", { status: 500 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Firma non valida", { status: 400 });
  }
  await handleStripeEvent(event); // se fallisce: 500, e Stripe ritenta
  revalidateTag(CATALOG_TAG, { expire: 0 });
  after(sendQueuedEmails);
  return Response.json({ received: true });
}

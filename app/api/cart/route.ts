import { cookies } from "next/headers";
import { z } from "zod";
import { readFresh } from "@/lib/catalog";
import { MAX_PER_VARIANT } from "@/lib/config";
import { ownReservations, PENDING_COOKIE } from "@/lib/orders";

const Body = z.object({ variantIds: z.array(z.number().int().positive()).max(30) });

/** Prezzi e disponibilità aggiornati per gli articoli nel carrello. */
export async function POST(req: Request) {
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Richiesta non valida" }, { status: 400 });
  const wanted = new Set(body.data.variantIds);
  const pending = z.uuid().safeParse((await cookies()).get(PENDING_COOKIE)?.value);
  const own = pending.success ? await ownReservations(pending.data) : new Map<number | null, number>();
  const lines = (await readFresh()).flatMap((i) => i.sizes.filter((s) => wanted.has(s.variantId)).map((s) => ({
    variantId: s.variantId, slug: i.slug, name: i.name, color: i.color, size: s.size, image: i.image, priceCents: i.priceCents, max: Math.min(s.available + (own.get(s.variantId) ?? 0), MAX_PER_VARIANT),
  })));
  return Response.json({ lines });
}

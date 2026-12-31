import { expect, test, type APIRequestContext } from "@playwright/test";
import { PAY, sql, variant } from "./helpers";

const SLUG = "sneaker-donna-con-platform-e-charm-taupe";
const buy = async (request: APIRequestContext, size: string, quantity = 1, slug = SLUG) => {
  const v = await variant(slug, size);
  return request.post("/api/checkout", { data: { items: [{ variantId: v.id, quantity }], subtotalCents: v.price * quantity } });
};
const sid = async (r: Awaited<ReturnType<typeof buy>>) => ((await r.json()) as { url: string }).url.split("/").pop()!;
const event = (request: APIRequestContext, id: string, type: string, extra = "") => request.post(`${PAY}/${id}/event?type=${type}${extra}`);
const status = async (id: string) => (await sql`select status, needs_review, shipping_method from orders where stripe_session_id = ${id}`)[0]!;

test("due clienti sull'ultimo paio: ne compra uno solo", async ({ playwright }) => {
  const v = await variant(SLUG, "36");
  await sql`update variants set stock = 1 where id = ${v.id}`;
  const people = await Promise.all(Array.from({ length: 6 }, () => playwright.request.newContext({ baseURL: "http://localhost:3100" })));
  const codes = (await Promise.all(people.map((p) => buy(p, "36")))).map((r) => r.status()).sort();
  expect(codes).toEqual([200, 409, 409, 409, 409, 409]);
  expect(await variant(SLUG, "36")).toMatchObject({ stock: 1, reserved: 1 });
});

test("webhook ripetuto: scorte ed email una volta sola", async ({ request }) => {
  const id = await sid(await buy(request, "37", 2));
  for (let i = 0; i < 3; i++) expect((await event(request, id, "checkout.session.completed", `&id=evt_doppio_${id}`)).status()).toBe(200);
  await event(request, id, "checkout.session.completed"); // stesso ordine, evento diverso
  expect(await variant(SLUG, "37")).toMatchObject({ stock: 1, reserved: 0 });
  expect((await sql`select count(*)::int as n from emails e join orders o on o.id = e.order_id where o.stripe_session_id = ${id}`)[0]!.n).toBe(2);
});

test("sessione scaduta: i pezzi tornano in vendita", async ({ request }) => {
  const id = await sid(await buy(request, "38", 3));
  expect(await variant(SLUG, "38")).toMatchObject({ stock: 3, reserved: 3 });
  await event(request, id, "checkout.session.expired");
  expect((await status(id)).status).toBe("expired");
  expect(await variant(SLUG, "38")).toMatchObject({ stock: 3, reserved: 0 });
});

test("pagamento differito: spedibile solo quando arrivano i soldi", async ({ request }) => {
  const id = await sid(await buy(request, "39"));
  await event(request, id, "checkout.session.completed", "&unpaid");
  expect((await status(id)).status).toBe("processing");
  expect(await variant(SLUG, "39")).toMatchObject({ stock: 3, reserved: 1 });
  await event(request, id, "checkout.session.async_payment_succeeded");
  expect((await status(id)).status).toBe("paid");
  expect(await variant(SLUG, "39")).toMatchObject({ stock: 2, reserved: 0 });
});

test("rimborso totale: ordine segnato, scorte invariate", async ({ request }) => {
  const id = await sid(await buy(request, "40"));
  await event(request, id, "checkout.session.completed");
  await event(request, id, "charge.refunded");
  expect((await status(id)).status).toBe("refunded");
  expect((await variant(SLUG, "40")).stock).toBe(2);
});

test("pagato dopo la scadenza e merce finita: ordine da controllare", async ({ request }) => {
  const id = await sid(await buy(request, "41"));
  await event(request, id, "checkout.session.expired");
  await sql`update variants set stock = 0 where id = ${(await variant(SLUG, "41")).id}`;
  await event(request, id, "checkout.session.completed");
  expect(await status(id)).toMatchObject({ status: "paid", needs_review: 1 });
  expect((await variant(SLUG, "41")).stock).toBe(0);
});

test("webhook perso: il controllo periodico recupera l'ordine", async ({ request }) => {
  const slug = "sneaker-donna-con-zip-e-zeppa-testa-di-moro";
  const id = await sid(await buy(request, "36", 1, slug));
  await request.post(`${PAY}/${id}/complete?nowebhook`, { maxRedirects: 0 });
  expect((await status(id)).status).toBe("pending");
  await sql`update orders set expires_at = now() - interval '1 hour' where stripe_session_id = ${id}`;
  expect((await request.get("/api/cron/maintenance")).status()).toBe(401);
  expect((await request.get("/api/cron/maintenance", { headers: { authorization: "Bearer cron-di-prova" } })).status()).toBe(200);
  expect((await status(id)).status).toBe("paid");
  expect((await variant(slug, "36")).stock).toBe(2);
});

test("richieste manomesse respinte", async ({ request }) => {
  const v = await variant(SLUG, "38");
  for (const data of [{}, { items: [], subtotalCents: 1 }, { items: [{ variantId: v.id, quantity: -1 }], subtotalCents: 1 }, { items: [{ variantId: v.id, quantity: 999 }], subtotalCents: 1 }])
    expect((await request.post("/api/checkout", { data })).status()).toBe(400);
  const cheap = await request.post("/api/checkout", { data: { items: [{ variantId: (await variant("sneaker-donna-con-platform-beige", "36")).id, quantity: 1 }], subtotalCents: 100 } });
  expect(cheap.status()).toBe(409);
  expect((await request.post("/api/webhooks/stripe", { data: "{}", headers: { "stripe-signature": "t=1,v1=falsa" } })).status()).toBe(400);
});

test("la pagina di un ordine non si apre senza la sua sessione", async ({ request }) => {
  const id = await sid(await buy(request, "37", 1, "sneaker-donna-con-zip-e-zeppa-testa-di-moro"));
  const [o] = await sql`select id from orders where stripe_session_id = ${id}`;
  expect((await request.get(`/ordine/${o!.id}`)).status()).toBe(404);
  expect((await request.get(`/ordine/${o!.id}?session_id=cs_test_inventata`)).status()).toBe(404);
  expect((await request.get(`/ordine/${o!.id}?session_id=${id}`)).status()).toBe(200);
});

test("i vecchi link Shopify portano alla scheda giusta", async ({ request }) => {
  const r = await request.get(`/products/${SLUG}`, { maxRedirects: 0 });
  expect(r.status()).toBe(308);
  expect(r.headers().location).toBe(`/prodotti/${SLUG}`);
});

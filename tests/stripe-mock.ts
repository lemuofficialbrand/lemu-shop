/** Finto Stripe per i test: crea sessioni, mostra una pagina di pagamento e invia webhook firmati davvero. */
import { createServer, type IncomingMessage } from "node:http";
import Stripe from "stripe";

type Session = Record<string, unknown> & { id: string; url: string; status: string; amount_subtotal: number; metadata: Record<string, string>; success_url: string; cancel_url: string };
const APP = "http://localhost:3100";
const SECRET = "whsec_finto";
const signer = new Stripe("sk_test_finta");
const sessions = new Map<string, Session>();
let seq = Date.now();

const read = async (req: IncomingMessage) => { let s = ""; for await (const c of req) s += c; return s; };
const group = (p: URLSearchParams, re: RegExp) => [...p].filter(([k]) => re.test(k));

export const paid = (s: Session, over: Record<string, unknown> = {}) => ({
  ...s, status: "complete", payment_status: "paid", payment_intent: `pi_${s.id}`, amount_total: s.amount_subtotal,
  customer_details: { email: "cliente@example.com", phone: "+390000000000" }, shipping_cost: { amount_total: 0, shipping_rate: "shr_1" },
  collected_information: { shipping_details: { name: "Cliente di Prova", address: { line1: "Via Prova 1", line2: null, postal_code: "00100", city: "Roma", state: "RM", country: "IT" } } }, ...over,
});

async function send(type: string, object: unknown, id = `evt_${++seq}`) {
  const payload = JSON.stringify({ id, object: "event", type, data: { object } });
  const header = signer.webhooks.generateTestHeaderString({ payload, secret: SECRET });
  return fetch(`${APP}/api/webhooks/stripe`, { method: "POST", body: payload, headers: { "stripe-signature": header } });
}

createServer(async (req, res) => {
  const url = new URL(req.url!, "http://localhost:4010");
  const json = (code: number, body: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const body = await read(req);
  const id = url.pathname.split("/").find((p) => p.startsWith("cs_"));
  const s = id ? sessions.get(id) : undefined;

  if (url.pathname === "/v1/checkout/sessions" && req.method === "POST") {
    const p = new URLSearchParams(body);
    const amounts = group(p, /unit_amount/).map(([, v]) => Number(v));
    if (amounts.includes(8990)) return json(500, { error: { type: "api_error", message: "guasto simulato" } }); // prezzo "magico": simula Stripe non disponibile
    const quantities = group(p, /^line_items\[\d+\]\[quantity\]/).map(([, v]) => Number(v));
    const sid = `cs_test_${++seq}`;
    const created: Session = {
      id: sid, object: "checkout.session", status: "open", payment_status: "unpaid", url: `http://localhost:4010/pay/${sid}`,
      amount_subtotal: amounts.reduce((t, a, i) => t + a * quantities[i]!, 0), metadata: { order_id: p.get("metadata[order_id]")! },
      success_url: p.get("success_url")!, cancel_url: p.get("cancel_url")!,
    };
    sessions.set(sid, created);
    return json(200, created);
  }
  if (!s) return url.pathname === "/health" ? json(200, {}) : json(404, { error: { message: "non trovata" } });
  if (url.pathname.endsWith("/expire")) {
    if (s.status !== "open") return json(400, { error: { type: "invalid_request_error", message: "sessione chiusa" } });
    s.status = "expired";
    return json(200, s);
  }
  if (url.pathname.startsWith("/v1/")) return json(200, s.status === "complete" ? paid(s) : s);
  if (url.pathname.endsWith("/complete")) { // paga
    s.status = "complete";
    if (!url.searchParams.has("nowebhook")) await send("checkout.session.completed", paid(s));
    res.writeHead(303, { location: s.success_url.replace("{CHECKOUT_SESSION_ID}", s.id) });
    return res.end();
  }
  if (url.pathname.endsWith("/event")) { // invia un evento a scelta: ?type=...&unpaid&id=...
    const q = url.searchParams;
    const type = q.get("type")!;
    const object = type === "charge.refunded" ? { payment_intent: `pi_${s.id}`, refunded: true } : type.endsWith("expired") || type.endsWith("failed") ? s : paid(s, q.has("unpaid") ? { payment_status: "unpaid" } : {});
    const r = await send(type, object, q.get("id") ?? undefined);
    return json(r.status, {});
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><html lang="it"><title>Pagamento di prova</title><link rel="icon" href="data:,"><h1>Pagamento di prova</h1><form method="post" action="/pay/${s.id}/complete"><button>Paga</button></form><a href="${s.cancel_url}">Torna al negozio</a>`);
}).listen(4010, () => console.log("Stripe finto su 4010"));

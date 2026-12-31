import { CONTACT, RETURN_DAYS, SHIPPING, siteUrl } from "../config";
import type { EmailKind, Order, OrderItem } from "../db/schema";
import { money } from "../money";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const days = (method: string | null) => {
  const m = method === "express" ? SHIPPING.express : SHIPPING.standard;
  return `${m.minDays}-${m.maxDays} giorni lavorativi`;
};

export function render(kind: EmailKind, order: Order, items: OrderItem[]) {
  const n = `#${order.number}`;
  const copy = {
    order_confirmed: { subject: `Ordine ${n} confermato`, title: "Grazie, ci siamo.", intro: `Abbiamo ricevuto il tuo ordine ${n}. Lo controlliamo, lo prepariamo e ti scriviamo appena parte. Dalla partenza arriva in ${days(order.shippingMethod)}.` },
    merchant_new_order: { subject: `${order.needsReview ? "DA CONTROLLARE: " : ""}Nuovo ordine ${n}, ${money(order.totalCents ?? 0)}`, title: `Nuovo ordine ${n}`, intro: order.needsReview ? "Attenzione: il pagamento è arrivato quando la merce non era più disponibile. Contatta il cliente o rimborsa da Stripe." : `Da spedire con ${order.shippingMethod === "express" ? "Express" : "Standard"}. Cliente: ${order.email ?? "-"}, tel. ${order.phone ?? "-"}.` },
    order_shipped: { subject: `Il tuo ordine ${n} è partito`, title: "È in viaggio.", intro: `Il pacco è partito e arriva in ${days(order.shippingMethod)}. Codice di tracciamento: ${order.tracking ?? "-"}.` },
  }[kind];
  const a = order.address;
  const address = a ? [a.name, a.line1, a.line2, `${a.postalCode ?? ""} ${a.city ?? ""} ${a.state ?? ""}`.trim()].filter((x): x is string => !!x) : [];
  const lines = items.map((i) => ({ label: `${i.name}, ${i.color}, taglia ${i.size}`, qty: i.quantity, total: money(i.unitCents * i.quantity) }));
  const returns = `Hai ${RETURN_DAYS} giorni dalla consegna per reso o cambio taglia. La spedizione del reso è a tuo carico. Per qualsiasi cosa scrivi a ${CONTACT.email}.`;

  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#FAF8F5;color:#161214;font:16px/1.55 Helvetica,Arial,sans-serif">
<table role="presentation" width="100%"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" style="max-width:560px">
<tr><td style="background:#6B1E2B;color:#fff;padding:32px 28px"><div style="font-weight:800;letter-spacing:4px">LEMU</div><h1 style="font-size:32px;line-height:1.1;margin:28px 0 0">${esc(copy.title)}</h1></td></tr>
<tr><td style="padding:28px 0"><p style="margin:0">${esc(copy.intro)}</p></td></tr>
<tr><td><table role="presentation" width="100%" style="border-collapse:collapse">${lines.map((l) => `<tr><td style="padding:12px 0;border-top:1px solid #E3DBD1">${esc(l.label)}<br><span style="color:#5A524C">Quantità ${l.qty}</span></td><td align="right" style="padding:12px 0;border-top:1px solid #E3DBD1;white-space:nowrap">${l.total}</td></tr>`).join("")}
<tr><td style="padding:12px 0;border-top:1px solid #E3DBD1">Spedizione</td><td align="right" style="border-top:1px solid #E3DBD1">${order.shippingCents ? money(order.shippingCents) : "Gratuita"}</td></tr>
<tr><td style="padding:12px 0;border-top:2px solid #161214"><strong>Totale, IVA inclusa</strong></td><td align="right" style="border-top:2px solid #161214"><strong>${money(order.totalCents ?? order.subtotalCents)}</strong></td></tr></table></td></tr>
${address.length ? `<tr><td style="padding:28px 0 0"><strong>Consegna a</strong><br>${address.map(esc).join("<br>")}</td></tr>` : ""}
<tr><td style="padding:28px 0 0;color:#5A524C;font-size:14px">${kind === "merchant_new_order" ? "" : esc(returns) + "<br><br>"}${esc(CONTACT.company)}, ${esc(CONTACT.address)}, P. IVA ${CONTACT.vat}<br>${esc(siteUrl())}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [copy.title, copy.intro, "", ...lines.map((l) => `${l.qty} x ${l.label}: ${l.total}`), `Spedizione: ${order.shippingCents ? money(order.shippingCents) : "gratuita"}`, `Totale: ${money(order.totalCents ?? order.subtotalCents)}`, "", ...address, "", kind === "merchant_new_order" ? "" : returns].join("\n");
  return { subject: copy.subject, html, text };
}

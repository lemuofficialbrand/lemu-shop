/** Regole commerciali del negozio. Cambiarle qui le cambia ovunque: sito, Stripe ed email. */
export const SHIPPING = {
  /** Come nel checkout attivo su lemu67.com: Standard gratuita, Express 9,90 €. */
  standard: { label: "Spedizione Standard", cents: 0, freeFromCents: 0, minDays: 3, maxDays: 5 },
  express: { label: "Spedizione Express", cents: 990, minDays: 1, maxDays: 2 },
} as const;

export const RETURN_DAYS = 30;
export const MAX_PER_VARIANT = 5;
export const RESERVATION_MINUTES = 31; // Stripe accetta sessioni di almeno 30 minuti

/**
 * Il prezzo barrato si può mostrare solo se è il più basso degli ultimi 30 giorni
 * (art. 17-bis Codice del Consumo). Metti true dopo averlo verificato.
 */
export const SHOW_PREVIOUS_PRICE = false;

export const CONTACT = {
  email: "lemuofficialbrand@gmail.com",
  company: "LEMU, ditta individuale",
  address: "Via Ugo La Malfa 77, 90146 Palermo (PA)",
  vat: "07062770826",
};

export const CATEGORIES = {
  stivaletti: "Stivaletti",
  stivali: "Stivali",
  sneaker: "Sneaker",
  decollete: "Décolleté",
  basse: "Ballerine e mocassini",
} as const;
export type Category = keyof typeof CATEGORIES;

export const standardShippingCents = (subtotal: number) =>
  subtotal >= SHIPPING.standard.freeFromCents ? 0 : SHIPPING.standard.cents;

export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

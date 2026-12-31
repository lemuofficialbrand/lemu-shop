"use client";
import { useSyncExternalStore } from "react";

export type CartLine = { variantId: number; slug: string; name: string; color: string; size: string; priceCents: number; max: number; quantity: number };
type State = { lines: CartLine[]; open: boolean; ready: boolean };

const KEY = "lemu-cart-v1";
const initial: State = { lines: [], open: false, ready: false };
let state = initial;
const listeners = new Set<() => void>();

const set = (next: Partial<State>, persist = true) => {
  state = { ...state, ...next };
  if (persist && next.lines) try { localStorage.setItem(KEY, JSON.stringify(state.lines)); } catch { /* navigazione privata: il carrello vive in memoria */ }
  listeners.forEach((l) => l());
};

function load() {
  let lines: CartLine[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (Array.isArray(raw)) lines = raw.filter((l): l is CartLine => Number.isInteger(l?.variantId) && Number.isInteger(l?.quantity) && l.quantity > 0 && typeof l.slug === "string" && Number.isInteger(l.priceCents));
  } catch { /* dati illeggibili: si riparte da vuoto */ }
  set({ lines, ready: true }, false);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("storage", onStorage);
    if (!state.ready) queueMicrotask(load);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}
const onStorage = (e: StorageEvent) => { if (e.key === KEY) load(); };

export const useCart = () => useSyncExternalStore(subscribe, () => state, () => initial);
export const subtotal = (lines: CartLine[]) => lines.reduce((s, l) => s + l.priceCents * l.quantity, 0);
export const count = (lines: CartLine[]) => lines.reduce((s, l) => s + l.quantity, 0);

export const cart = {
  open: () => set({ open: true }),
  close: () => set({ open: false }),
  add(line: Omit<CartLine, "quantity">) {
    const found = state.lines.find((l) => l.variantId === line.variantId);
    const quantity = Math.min((found?.quantity ?? 0) + 1, line.max);
    set({ lines: found ? state.lines.map((l) => (l === found ? { ...line, quantity } : l)) : [...state.lines, { ...line, quantity }], open: true });
  },
  setQuantity: (id: number, quantity: number) =>
    set({ lines: quantity < 1 ? state.lines.filter((l) => l.variantId !== id) : state.lines.map((l) => (l.variantId === id ? { ...l, quantity: Math.min(quantity, l.max) } : l)) }),
  clear: () => set({ lines: [] }),
  /** Riallinea prezzi e scorte al negozio. Restituisce un avviso se qualcosa è cambiato. */
  async refresh(): Promise<string | null> {
    if (!state.lines.length) return null;
    const res = await fetch("/api/cart", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variantIds: state.lines.map((l) => l.variantId) }) });
    if (!res.ok) return null;
    const { lines } = (await res.json()) as { lines: Omit<CartLine, "quantity">[] };
    const notes: string[] = [];
    const next = state.lines.flatMap((old) => {
      const now = lines.find((l) => l.variantId === old.variantId);
      if (!now || now.max < 1) { notes.push(`${old.name}, taglia ${old.size}: esaurito, lo abbiamo tolto.`); return []; }
      if (now.max < old.quantity) notes.push(`${old.name}, taglia ${old.size}: ne ${now.max === 1 ? "resta 1" : `restano ${now.max}`}.`);
      if (now.priceCents !== old.priceCents) notes.push(`${old.name}: il prezzo è cambiato.`);
      return [{ ...now, quantity: Math.min(old.quantity, now.max) }];
    });
    set({ lines: next.map(({ variantId, slug, name, color, size, priceCents, max, quantity }) => ({ variantId, slug, name, color, size, priceCents, max, quantity })) });
    return notes.join(" ") || null;
  },
};

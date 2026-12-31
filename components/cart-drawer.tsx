"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { cart, count, useCart } from "./cart-store";
import { CartView } from "./cart-view";

export function CartDrawer() {
  const ref = useRef<HTMLDialogElement>(null);
  const { open, lines } = useCart();
  const path = usePathname();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open]);
  useEffect(() => cart.close(), [path]);

  // La pagina carrello mostra già tutto: niente secondo carrello nascosto.
  if (path === "/carrello") return null;
  return (
    <dialog ref={ref} className="drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh w-full max-w-[30rem]" aria-labelledby="cart-title"
      onClose={cart.close} onClick={(e) => e.target === e.currentTarget && cart.close()}>
      <div className="flex h-full flex-col px-5 pb-5 pt-3 sm:px-7">
        <div className="flex items-center justify-between border-b border-line pb-2">
          <h2 id="cart-title" className="title text-2xl">Carrello{lines.length ? ` (${count(lines)})` : ""}</h2>
          <button type="button" onClick={cart.close} className="pill -mr-3">Chiudi</button>
        </div>
        <CartView active={open} onNavigate={cart.close} />
      </div>
    </dialog>
  );
}

export function CartButton() {
  const { lines } = useCart();
  const n = count(lines);
  if (usePathname() === "/carrello") return null;
  return (
    <button type="button" onClick={cart.open} className="btn min-h-11 px-5 py-2" aria-label={`Apri il carrello, ${n} articoli`} data-testid="cart-button">
      Carrello{n > 0 && <span className="tabular-nums">{n}</span>}
    </button>
  );
}

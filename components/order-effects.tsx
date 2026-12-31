"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { cart } from "./cart-store";

/** Svuota il carrello una volta sola per ordine e, se la conferma tarda, ricontrolla. */
export function OrderEffects({ orderId, waiting }: { orderId: string; waiting: boolean }) {
  const router = useRouter();
  useEffect(() => {
    const key = `lemu-done-${orderId}`;
    if (!localStorage.getItem(key)) { localStorage.setItem(key, "1"); cart.clear(); }
  }, [orderId]);
  useEffect(() => {
    if (!waiting) return;
    let n = 0;
    const t = setInterval(() => (++n > 20 ? clearInterval(t) : router.refresh()), 2500);
    return () => clearInterval(t);
  }, [waiting, router]);
  return null;
}

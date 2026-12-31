"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { Filters as F } from "@/lib/catalog";
import { CATEGORIES } from "@/lib/config";

type Props = { value: F; sizes: string[]; colors: { name: string; hex: string }[]; total: number };

export function Filters({ value, sizes, colors, total }: Props) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (patch: F) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...value, ...patch })) if (v) q.set(k, v);
    start(() => router.replace(q.size ? `/scarpe?${q}` : "/scarpe", { scroll: false }));
  };
  const select = "min-h-11 w-full min-w-0 rounded-full border border-ink/50 bg-paper px-4 text-note font-semibold sm:w-auto";
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4" aria-busy={pending}>
      <fieldset className="min-w-0">
        <legend className="mb-2 font-semibold">La tua taglia</legend>
        <div className="no-bar -mx-(--gutter) flex gap-2 overflow-x-auto px-(--gutter) py-1">
          {sizes.map((s) => (
            <button key={s} type="button" aria-pressed={value.taglia === s} onClick={() => go({ taglia: value.taglia === s ? undefined : s })}
              className="pill min-w-13 border border-ink/50 aria-pressed:bg-ink aria-pressed:text-paper">{s}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <select aria-label="Categoria" value={value.categoria ?? ""} onChange={(e) => go({ categoria: e.target.value })} className={select}>
          <option value="">Tutti i modelli</option>
          {Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select aria-label="Colore" value={value.colore ?? ""} onChange={(e) => go({ colore: e.target.value })} className={select}>
          <option value="">Tutti i colori</option>
          {colors.map((c) => <option key={c.name}>{c.name}</option>)}
        </select>
        <select aria-label="Ordina" value={value.ordina ?? ""} onChange={(e) => go({ ordina: e.target.value })} className={select}>
          <option value="">In evidenza</option>
          <option value="prezzo-crescente">Prezzo più basso</option>
          <option value="prezzo-decrescente">Prezzo più alto</option>
        </select>
        <p role="status" className="self-center px-2 text-note text-muted sm:ml-auto" data-testid="result-count">{pending ? "Aggiorno…" : `${total} ${total === 1 ? "modello" : "modelli"}`}</p>
      </div>
    </div>
  );
}

import { WOMEN_SIZES } from "@/lib/sizes";

export function SizeTable() {
  return (
    <table className="w-full border-collapse text-left tabular-nums">
      <thead><tr className="border-b-2 border-ink">{["EU / IT", "Piede (cm)", "UK", "US"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-bold">{h}</th>)}</tr></thead>
      <tbody>{WOMEN_SIZES.map(([eu, uk, us, cm]) => <tr key={eu} className="border-b border-line"><th scope="row" className="py-2.5 pr-3 font-bold">{eu}</th><td className="pr-3">{cm}</td><td className="pr-3">{uk}</td><td>{us}</td></tr>)}</tbody>
    </table>
  );
}
export const MEASURE = ["Misurati la sera, con le calze che userai: il piede è un po' più gonfio.", "Appoggia il piede su un foglio, con il tallone contro il muro.", "Segna il punto più lontano e misura in centimetri dal muro al segno.", "Ripeti con l'altro piede e usa la misura più lunga. Tra due taglie, scegli la più grande."];

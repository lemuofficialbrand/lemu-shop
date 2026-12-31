import { InfoPage } from "@/components/info-page";
import { MEASURE, SizeTable } from "@/components/size-table";
import { CONTACT } from "@/lib/config";
export const metadata = { title: "Guida taglie" };
export default function Page() {
  return (
    <InfoPage title="Guida taglie">
      <h2>Come misurare il piede</h2>
      <ol className="grid list-decimal gap-2 pl-6">{MEASURE.map((m) => <li key={m}>{m}</li>)}</ol>
      <h2>Taglie donna</h2>
      <SizeTable />
      <p>La tabella è indicativa: ogni modello può vestire in modo un po' diverso. Hai dubbi? Scrivi a <a className="link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> con la misura del piede.</p>
    </InfoPage>
  );
}

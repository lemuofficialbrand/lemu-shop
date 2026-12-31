import { InfoPage } from "@/components/info-page";
import { CONTACT, RETURN_DAYS, SHIPPING } from "@/lib/config";
import { money } from "@/lib/money";
export const metadata = { title: "Spedizioni e resi" };
const mail = <a className="link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>;
export default function Page() {
  const { standard: s, express: e } = SHIPPING;
  return (
    <InfoPage title="Spedizioni e resi">
      <h2>Spedizione</h2>
      <p>Spediamo in tutta Italia. Il tuo ordine parte entro 2-3 giorni e ricevi un'email con il codice per seguirlo.</p>
      <p><strong>Standard, {s.cents ? money(s.cents) : "gratuita"}.</strong> Consegna in {s.minDays}-{s.maxDays} giorni lavorativi.{s.cents > 0 && ` Gratuita per ordini da ${money(s.freeFromCents)}.`}</p>
      <p><strong>Express, {money(e.cents)}.</strong> Consegna in {e.minDays}-{e.maxDays} giorni lavorativi.</p>
      <h2>Reso o cambio taglia</h2>
      <p>Hai {RETURN_DAYS} giorni dalla consegna. Il prodotto deve essere integro, non usato e nella confezione originale.</p>
      <ol className="grid list-decimal gap-2 pl-6">
        <li>Scrivi a {mail} con il numero d'ordine: ti rispondiamo con l'indirizzo.</li>
        <li>Rimetti le scarpe nella loro scatola e usa un imballo esterno resistente.</li>
        <li>Spedisci con il corriere che preferisci e mandaci il numero di tracking.</li>
      </ol>
      <p>La spedizione di ritorno è a tuo carico. Il rimborso arriva sullo stesso metodo di pagamento entro 14 giorni da quando riceviamo il reso. Per un cambio, spediamo la nuova taglia appena arriva la tua.</p>
      <p>Resta sempre valido il diritto di recesso di 14 giorni previsto dal Codice del Consumo.</p>
    </InfoPage>
  );
}

import { InfoPage } from "@/components/info-page";
import { CONTACT } from "@/lib/config";
export const metadata = { title: "Contatti" };
export default function Page() {
  return (
    <InfoPage title="Contatti">
      <p>Una domanda su un modello, una taglia o un ordine? Scrivici, e se riguarda un ordine aggiungi il numero.</p>
      <p><a className="btn" href={`mailto:${CONTACT.email}`}>Scrivi un'email</a></p>
      <address className="not-italic">{CONTACT.email}<br />{CONTACT.company}<br />{CONTACT.address}<br />P. IVA {CONTACT.vat}</address>
    </InfoPage>
  );
}

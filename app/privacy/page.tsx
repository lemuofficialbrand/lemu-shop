import { InfoPage } from "@/components/info-page";
import { CONTACT } from "@/lib/config";
export const metadata = { title: "Privacy" };
export default function Page() {
  return (
    <InfoPage title="Privacy">
      <p>Titolare del trattamento: {CONTACT.company}, {CONTACT.address}, P. IVA {CONTACT.vat}.</p>
      <h2>Quali dati usiamo</h2>
      <p>Quando compri: nome, email, telefono, indirizzo di consegna e prodotti ordinati. Ci servono per eseguire il contratto, spedire, assisterti e rispettare gli obblighi fiscali.</p>
      <h2>Pagamento</h2>
      <p>Il pagamento avviene sulle pagine di Stripe. I dati della carta non passano da noi e non li conserviamo.</p>
      <h2>Chi li riceve</h2>
      <p>Solo chi serve a gestire l'ordine: Stripe per il pagamento, Resend per le email sull'ordine, il corriere per la consegna e i fornitori che ospitano il sito.</p>
      <h2>Cookie e memoria del browser</h2>
      <p>Usiamo solo strumenti tecnici: il carrello è salvato nel tuo browser e un cookie di un'ora collega il carrello al pagamento aperto. Nessuna profilazione.</p>
      <h2>I tuoi diritti</h2>
      <p>Puoi chiedere accesso, correzione, cancellazione, limitazione e portabilità dei dati scrivendo a <a className="link" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>, e rivolgerti al Garante per la protezione dei dati personali.</p>
    </InfoPage>
  );
}

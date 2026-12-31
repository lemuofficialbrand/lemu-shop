import Link from "next/link";
import { InfoPage } from "@/components/info-page";
export default function NotFound() {
  return <InfoPage title="Passo falso."><p>Questa pagina non c'è, o la scarpa non è più in vendita.</p><p><Link href="/scarpe" className="btn">Guarda le scarpe</Link></p></InfoPage>;
}

import Link from "next/link";
import { CONTACT } from "@/lib/config";

const links = [["/scarpe", "Tutte le scarpe"], ["/guida-taglie", "Guida taglie"], ["/spedizioni-e-resi", "Spedizioni e resi"], ["/contatti", "Contatti"], ["/privacy", "Privacy"]] as const;

export function Footer() {
  return (
    <footer className="gutter overflow-hidden bg-vino pt-14 text-paper">
      <div className="grid gap-10 sm:grid-cols-2">
        <ul className="grid gap-1">{links.map(([href, label]) => <li key={href}><Link href={href} className="link inline-flex min-h-11 items-center">{label}</Link></li>)}</ul>
        <address className="not-italic sm:text-right">
          {CONTACT.company}<br />{CONTACT.address}<br />P. IVA {CONTACT.vat}<br />
          <a href={`mailto:${CONTACT.email}`} className="link inline-flex min-h-11 items-center">{CONTACT.email}</a>
        </address>
      </div>
      <p aria-hidden className="display -mb-[0.13em] mt-8 select-none text-[25vw] leading-[0.8]">LEMU</p>
    </footer>
  );
}

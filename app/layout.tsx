import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { siteUrl } from "@/lib/config";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "LEMU. Scarpe da donna comode ed eleganti", template: "%s | LEMU" },
  description: "Stivaletti, stivali, sneaker e décolleté da donna. Spedizione standard gratuita in Italia, 30 giorni per il cambio taglia.",
  openGraph: { siteName: "LEMU", locale: "it_IT", type: "website" },
};
export const viewport: Viewport = { themeColor: "#6b1e2b" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" className={archivo.variable}>
      <body className="font-sans">
        <a href="#contenuto" className="btn fixed left-3 top-3 z-50 -translate-y-24 focus:translate-y-0">Vai al contenuto</a>
        {children}
        <CartDrawer />
      </body>
    </html>
  );
}

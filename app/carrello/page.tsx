import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
export const metadata: Metadata = { title: "Carrello", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ annullato?: string }> }) {
  const { annullato } = await searchParams;
  return (
    <>
      <Header field="vino" />
      <main id="contenuto" className="gutter mx-auto max-w-[calc(40rem+2*var(--gutter))] pb-24 pt-10">
        <h1 className="title text-4xl">Carrello</h1>
        {annullato && <p role="status" className="mt-4 border-l-4 border-vino px-4 py-3">Pagamento annullato: non ti è stato addebitato nulla. Il carrello è come l'avevi lasciato.</p>}
        <CartView active />
      </main>
      <Footer />
    </>
  );
}

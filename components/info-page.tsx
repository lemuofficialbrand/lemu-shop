import { Footer } from "./footer";
import { Header } from "./header";

export function InfoPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Header field="vino" />
      <main id="contenuto">
        <div data-field="vino" className="gutter pb-7 pt-6 lg:pb-10 lg:pt-10"><h1 className="display text-[clamp(2.1rem,7vw,6.5rem)] uppercase">{title}</h1></div>
        <div className="gutter grid max-w-[calc(46rem+2*var(--gutter))] gap-5 py-12 text-[1.15rem] [&_h2]:title [&_h2]:mt-6 [&_h2]:text-2xl">{children}</div>
      </main>
      <Footer />
    </>
  );
}

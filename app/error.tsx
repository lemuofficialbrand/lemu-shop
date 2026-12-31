"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main data-field="vino" className="gutter grid min-h-svh content-center justify-items-start gap-6">
      <h1 className="display text-[clamp(2.1rem,7vw,6.5rem)] uppercase">Qualcosa non va.</h1>
      <p className="prose-w text-[1.2rem]">Non riusciamo a caricare la pagina. Il tuo carrello è salvo.</p>
      <button type="button" className="btn" onClick={reset}>Riprova</button>
    </main>
  );
}

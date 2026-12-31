# LEMU: design system

Riferimenti: i siti mostrati nel reel (prodotto gigante scontornato su un solo colore pieno, titolo enorme che lo tocca, navigazione a pillola). Palette di partenza: la proposta "LEMU Vino". Nessun file Figma disponibile.

1. **Font scale.** Un solo font variabile, Archivo: largo e nerissimo nei titoli, normale nel testo. Titolo hero `12.6vw` su telefono, `7.6vw` da 1024px; titolo sezione `clamp(2rem, 5vw, 4.5rem)`; prodotto `clamp(1.75rem, 3vw, 2.75rem)`; testo 17px; note 15px. Nessun testo sotto i 14px.
2. **Griglia.** Margine laterale `clamp(16px, 4vw, 64px)`. Campi colore a tutta larghezza e a spigolo vivo; i controlli sono pillole. Catalogo 2 colonne su telefono, 3 da 768px, 4 da 1200px. Scheda prodotto: campo 7/12, acquisto 5/12.
3. **Token colore.** Carta `#FAF8F5`, inchiostro `#161214`, vino `#6B1E2B`. Il campo dipende dal colore della scarpa: cuoio e chiari su vino, bordeaux su cipria `#EDC4B8`, nero su ambra `#E39A5C`, marroni su sabbia `#E8D3B4`, blu su cielo `#BFD0DE`. Il bottone d'acquisto è sempre inchiostro.
4. **Hover, focus, pressione.** Focus: anello 3px staccato di 3px, sempre visibile. Pressione: `scale(.97)` in 160ms. Hover solo con mouse. Curve: `cubic-bezier(.23,1,.32,1)` per entrare, `cubic-bezier(.32,.72,0,1)` per il carrello. Con "riduci movimento" restano solo le dissolvenze.
5. **Mobile-first.** Base 390px. Categorie in una riga scorrevole, senza menu nascosto. Bersagli di almeno 44px. Su telefono il bottone d'acquisto resta in basso quando quello principale esce dallo schermo.

## Effetti 3D e profondità

Motore: `lib/scene3d.ts`, senza librerie. Una telecamera vera, quindi ciò che è vicino si muove più di ciò che è lontano.

- **Scarpa** (`components/shoe-3d.tsx`), in home e nella pagina prodotto: galleggia, si gira trascinandola, segue mouse e scorrimento. La luce si sposta con il mouse e fa risaltare la grana della pelle. L'ombra cade sul fondo dietro.
- **Pezzetti di pelle**: 26 ritagli davanti e dietro la scarpa, colorati dalla sua foto e dall'accento della pagina. Più sono lontani dal piano della scarpa, più sono sfocati.
- **Scena "Guardale da vicino"** (`components/depth-scene.tsx`), in home: lo scorrimento muove la telecamera. Una scarpa arriva da lontano, sfocata, nel buio; altre tre si aprono da dietro a distanze diverse. I modelli si cambiano in `DEPTH`, in `app/page.tsx`: scegli scarpe chiare, le nere spariscono sul fondo scuro.
- **Volume**: è stimato dal profilo, non è una scansione. La rotazione si ferma a circa 35 gradi: il lato opposto non è mai stato fotografato e non va inventato.
- **Mappe**: `public/depth/*.webp`, una per ogni file in `public/cutouts`. Per una scarpa nuova: `python scripts/depth.py` dalla cartella del progetto (servono numpy, scipy, Pillow).
- **Riserve**: senza WebGL restano le foto. Con "riduci movimento" niente si muove da solo. Se il dispositivo fatica, prima cala la risoluzione, poi si ferma il movimento continuo. Fuori dallo schermo non si disegna.

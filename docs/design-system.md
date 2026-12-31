# LEMU: design system

Riferimenti: i siti mostrati nel reel (prodotto gigante scontornato su un solo colore pieno, titolo enorme che lo tocca, navigazione a pillola). Palette di partenza: la proposta "LEMU Vino". Nessun file Figma disponibile.

1. **Font scale.** Un solo font variabile, Archivo: largo e nerissimo nei titoli, normale nel testo. Titolo hero `12.6vw` su telefono, `7.6vw` da 1024px; titolo sezione `clamp(2rem, 5vw, 4.5rem)`; prodotto `clamp(1.75rem, 3vw, 2.75rem)`; testo 17px; note 15px. Nessun testo sotto i 14px.
2. **Griglia.** Margine laterale `clamp(16px, 4vw, 64px)`. Campi colore a tutta larghezza e a spigolo vivo; i controlli sono pillole. Catalogo 2 colonne su telefono, 3 da 768px, 4 da 1200px. Scheda prodotto: campo 7/12, acquisto 5/12.
3. **Token colore.** Carta `#FAF8F5`, inchiostro `#161214`, vino `#6B1E2B`. Il campo dipende dal colore della scarpa: cuoio e chiari su vino, bordeaux su cipria `#EDC4B8`, nero su ambra `#E39A5C`, marroni su sabbia `#E8D3B4`, blu su cielo `#BFD0DE`. Il bottone d'acquisto è sempre inchiostro.
4. **Hover, focus, pressione.** Focus: anello 3px staccato di 3px, sempre visibile. Pressione: `scale(.97)` in 160ms. Hover solo con mouse. Curve: `cubic-bezier(.23,1,.32,1)` per entrare, `cubic-bezier(.32,.72,0,1)` per il carrello. Con "riduci movimento" restano solo le dissolvenze.
5. **Mobile-first.** Base 390px. Categorie in una riga scorrevole, senza menu nascosto. Bersagli di almeno 44px. Su telefono il bottone d'acquisto resta in basso quando quello principale esce dallo schermo.

## Effetti 3D

- **Scarpa** (`components/shoe-3d.tsx`): in home e nella pagina prodotto la foto diventa una superficie WebGL con volume. Si gira trascinandola, segue il mouse e lo scorrimento. Nessuna libreria.
- **Volume**: è stimato dal profilo della scarpa, non è una scansione. Per questo la rotazione si ferma a circa 35 gradi: il lato opposto non è mai stato fotografato e non va inventato.
- **Mappe**: `public/depth/*.webp`, una per ogni file in `public/cutouts`. Per una scarpa nuova: `python scripts/depth.py` dalla cartella del progetto (servono numpy, scipy, Pillow).
- **Schede**: ruotano in prospettiva con lo scorrimento (solo CSS, dove il browser lo supporta) e si sollevano con il mouse.
- **Riserve**: senza WebGL resta la foto; con "riduci movimento" la scarpa gira solo se la trascini.

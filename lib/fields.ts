/** Il campo di colore dietro ogni scarpa, scelto perché la scarpa stacchi. */
export type Field = "vino" | "cipria" | "ambra" | "sabbia" | "cielo";
const byColor: Record<string, Field> = {
  Nero: "ambra", Bordeaux: "cipria", "Testa di moro": "sabbia", Marrone: "sabbia", Blu: "cielo",
  Cuoio: "vino", Taupe: "vino", Tortora: "vino", Beige: "vino", Bianco: "vino",
};
export const fieldFor = (color: string): Field => byColor[color] ?? "sabbia";
export const cutout = (slug: string) => `/cutouts/${slug}.webp`;

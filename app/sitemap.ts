import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { CATEGORIES, siteUrl } from "@/lib/config";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const paths = ["", "/scarpe", "/guida-taglie", "/spedizioni-e-resi", "/contatti", ...Object.keys(CATEGORIES).map((c) => `/scarpe?categoria=${c}`), ...(await getCatalog()).map((i) => `/prodotti/${i.slug}`)];
  return paths.map((p) => ({ url: siteUrl() + p }));
}

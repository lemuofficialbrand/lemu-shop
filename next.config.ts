import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  images: { formats: ["image/avif", "image/webp"], qualities: [75, 82], deviceSizes: [390, 640, 828, 1080, 1440, 1920], minimumCacheTTL: 2_678_400 },
  // I vecchi indirizzi Shopify continuano a funzionare: non si perdono link, inserzioni e posizionamento.
  redirects: async () => [
    { source: "/products/:slug", destination: "/prodotti/:slug", permanent: true },
    { source: "/collections/:path*", destination: "/scarpe", permanent: false },
    { source: "/cart", destination: "/carrello", permanent: true },
    { source: "/pages/guida-taglie", destination: "/guida-taglie", permanent: true },
    { source: "/pages/resi-e-cambi", destination: "/spedizioni-e-resi", permanent: true },
    { source: "/pages/spedizioni", destination: "/spedizioni-e-resi", permanent: true },
    { source: "/pages/contattaci", destination: "/contatti", permanent: true },
  ],
  headers: async () => [{ source: "/:path*", headers: [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ] }],
};
export default config;

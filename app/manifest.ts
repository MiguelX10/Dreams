import type { MetadataRoute } from "next";

/** Manifest de la PWA instalable (RNF-11). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Oneiro — guía de sueños lúcidos",
    short_name: "Oneiro",
    description: "Tu guía de sueños lúcidos, con voz.",
    lang: "es-MX",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0b0d1a",
    theme_color: "#0b0d1a",
    categories: ["health", "lifestyle"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

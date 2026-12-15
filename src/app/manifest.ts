import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "KidsGo",
    short_name: "KidsGo",
    description: "Transporte escolar compartido entre familias del mismo colegio.",
    lang: "es",
    start_url: "/",
    display: "standalone",
    background_color: "#f0f9f7",
    theme_color: "#0f766e",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // Versión con fondo a sangre y el coche en la zona segura, para los iconos redondeados de Android.
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

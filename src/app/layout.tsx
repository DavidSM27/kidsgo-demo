import type { Metadata, Viewport } from "next";
import "./globals.css";
import SincronizarPestanas from "@/components/SincronizarPestanas";

export const metadata: Metadata = {
  // Sin `title` aquí: cada página pone el suyo con <title> ("Sección · KidsGo") y el de los metadatos ganaría siempre.
  description: "Transporte escolar compartido entre familias del mismo colegio.",
  // El icono de Apple (180 px) sale de src/app/apple-icon.png por convención de Next.
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body className="md:flex md:min-h-dvh md:items-center md:justify-center">
        {/* Marco de móvil: pantalla completa en móvil, 390x844 centrado en escritorio. */}
        <div className="marco-movil relative flex h-dvh w-full flex-col overflow-hidden bg-fondo md:h-[844px] md:max-h-[calc(100dvh-2rem)] md:w-[390px] md:rounded-[2.5rem] md:shadow-2xl md:ring-8 md:ring-white">
          <SincronizarPestanas />
          {children}
        </div>
      </body>
    </html>
  );
}

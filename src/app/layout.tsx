import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";
import "./globals.css";
import Sincronizador from "@/components/Sincronizador";

const rubik = Rubik({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-rubik", display: "swap" });

export const metadata: Metadata = {
  // Sin `title` aquí: cada página pone el suyo con <title> ("Sección · KidsGo") y el de los metadatos ganaría siempre.
  description: "Transporte escolar compartido entre familias del mismo colegio.",
  // El icono de Apple (180 px) sale de src/app/apple-icon.png por convención de Next.
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }] },
};

export const viewport: Viewport = {
  themeColor: "#1d2a44",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={rubik.variable}>
      <body className="md:flex md:min-h-dvh md:items-center md:justify-center">
        {/* Marco de móvil: pantalla completa en móvil, 390x844 centrado en escritorio. */}
        <div className="marco-movil relative flex h-dvh w-full flex-col overflow-hidden bg-fondo md:h-[844px] md:max-h-[calc(100dvh-2rem)] md:w-[390px] md:rounded-[2rem] md:border-2 md:border-linea md:shadow-flota">
          <Sincronizador />
          {children}
        </div>
      </body>
    </html>
  );
}

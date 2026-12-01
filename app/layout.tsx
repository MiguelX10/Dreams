import type { Metadata, Viewport } from "next";
import { Fraunces, Geist } from "next/font/google";
import { headers } from "next/headers";
import { AuthProvider } from "@/components/auth-provider";
import { ServiceWorker } from "@/components/service-worker";
import { Starfield } from "@/components/motion/starfield";
import { AiModeBanner } from "@/components/ai-mode-banner";
import { t } from "@/lib/i18n/es-MX";
import "./globals.css";

// Fuentes autoalojadas por next/font (sin peticiones a Google desde el navegador; CSP 'self').
const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], axes: ["SOFT", "opsz"] });

export const metadata: Metadata = {
  title: { default: t.app.nombre, template: `%s · ${t.app.nombre}` },
  description: t.app.lema,
  applicationName: t.app.nombre,
  appleWebApp: { capable: true, title: t.app.nombre, statusBarStyle: "black-translucent" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#070815",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Leer cabeceras fuerza el render dinámico: necesario para que Next aplique
  // el nonce de la CSP (generado en proxy.ts) a sus scripts.
  await headers();
  return (
    <html lang="es-MX" className={`${geist.variable} ${fraunces.variable} sky h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <AiModeBanner />
        <Starfield />
        <AuthProvider>{children}</AuthProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}

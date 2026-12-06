import type { Metadata } from "next";
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Nexo · Gestión de ventas",
  description:
    "Equipos disponibles, compras al precio de lista y una red de revendedores con oportunidades para crecer.",
  icons: { icon: "/favicon.svg" },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR">
      <body>{children}</body>
    </html>
  );
}

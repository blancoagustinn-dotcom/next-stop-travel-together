import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Next Stop Travel Together — Planner & Métricas",
  description:
    "Plataforma de contenido para planificar redes y analizar métricas.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}

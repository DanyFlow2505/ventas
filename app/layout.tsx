import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar"; // Importamos tu nuevo Navbar
import { ToastProvider } from "@/components/ui/toast-provider";
import MobileBottomNav from "@/components/mobile-bottom-nav";
import PageTransition from "@/components/page-transition";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Directorio Comunitario | Querétaro",
  description: "Conecta con los mejores negocios y servicios de tu comunidad local.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen app-surface`}
      >
        <ToastProvider>
          <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-primary/12 blur-3xl" />
            <div className="absolute top-1/4 -right-24 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
            <div className="absolute -bottom-32 left-1/3 h-[28rem] w-[28rem] rounded-full bg-primary/8 blur-3xl" />
          </div>
          <Navbar />
          <div className="pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-4">
            <PageTransition>{children}</PageTransition>
          </div>
          <MobileBottomNav />
        </ToastProvider>
      </body>
    </html>
  );
}
import type { Metadata, Viewport } from "next";
import { Header } from "@/components/header";
import { SmartiveLogo } from "@/components/smartive-logo";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sammelbestellung bei biofüralle.ch · smartive",
  description: "Wöchentliche Sammelbestellung bei biofüralle.ch fürs Büro",
};

export const viewport: Viewport = {
  themeColor: "#262626",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de-CH" className="h-full">
      <body className="flex min-h-full flex-col bg-canvas text-light">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-raised focus:px-4 focus:py-2"
        >
          Zum Inhalt
        </a>
        <Header />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 sm:px-6">
          {children}
        </main>
        <footer className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 pb-8 pt-4 text-sm sm:px-6">
          <SmartiveLogo height={16} />
          <span>Sammelbestellung bei biofüralle.ch</span>
        </footer>
      </body>
    </html>
  );
}

import type { ReactNode } from "react";
import "./globals.css";
import { Jost } from "next/font/google";
import Script from "next/script";
import { AuthGate } from "@/features/account/components/AuthGate";
import { CookieNotice } from "@/features/shell/components/CookieNotice";
import { Footer } from "@/features/shell/components/Footer";
import { Header } from "@/features/shell/components/Header";
import { Tx } from "@/features/shell/i18n";
import { Providers } from "@/features/shell/providers";

const jost = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-jost",
});

export const metadata = {
  title: {
    default: "Darley Leal",
    template: "%s — Darley Leal",
  },
  description: "Poucas coisas. Bem escolhidas. Casa, vestir e as escolhas do cotidiano.",
  applicationName: "Darley Leal",
};

export const viewport = {
  themeColor: "#F3EBDD",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={jost.variable} suppressHydrationWarning>
      <body>
        <Script id="dl-theme" strategy="beforeInteractive">
          {`try{var r=document.documentElement;if(localStorage.getItem("dl-theme")==="dark")r.dataset.theme="dark";if(localStorage.getItem("dl-language")==="en")r.lang="en"}catch(e){}`}
        </Script>
        <Providers>
          <AuthGate>
            <a className="skip" href="#conteudo">
              <Tx>Ir ao conteúdo</Tx>
            </a>
            <CookieNotice />
            <Header />
            <main id="conteudo">{children}</main>
            <Footer />
          </AuthGate>
        </Providers>
      </body>
    </html>
  );
}

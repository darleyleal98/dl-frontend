import "./globals.css";
import { Jost } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";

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
  description: "Casa pequena. Velas, objetos e vestir masculino, pelo mesmo critério.",
  applicationName: "Darley Leal",
};

export const viewport = {
  themeColor: "#F3EBDD",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={jost.variable}>
      <body>
        <Providers>
          <a className="skip" href="#conteudo">
            Ir ao conteúdo
          </a>
          <Header />
          <main id="conteudo">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}

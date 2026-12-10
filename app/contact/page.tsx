import { ContactForm } from "@/features/contact/components/ContactForm";
import { Tx } from "@/features/shell/i18n";

export const metadata = { title: "Contato" };

export default function ContactPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1><Tx>Contato</Tx></h1>
        <p className="lede"><Tx>E-mail, telefone e endereço serão definidos pela marca.</Tx></p>
      </header>
      <div className="prose">
        <ContactForm />
      </div>
    </div>
  );
}

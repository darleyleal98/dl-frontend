import { ContactForm } from "@/features/contact/components/ContactForm";

export const metadata = { title: "Contato" };

export default function ContactPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Contato</h1>
        <p className="lede">E-mail, telefone e endereço serão definidos pela marca.</p>
      </header>
      <div className="prose">
        <ContactForm />
      </div>
    </div>
  );
}

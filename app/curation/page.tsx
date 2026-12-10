import { Tx } from "@/features/shell/i18n";

export const metadata = {
  title: "Curadoria",
  description: "Cada escolha carrega um olhar. Qualidade, identidade e coerência estética.",
};

export default function CurationPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1><Tx>Uma seleção com identidade.</Tx></h1>
      </header>
      <div className="prose">
        <p>
          <Tx>Cada escolha carrega um olhar. Valorizamos produtos que apresentam qualidade, identidade e coerência estética.</Tx>
        </p>
        <p>
          <Tx>
            Buscamos o equilíbrio entre funcionalidade, materiais, formas e detalhes. Não se trata de escolher mais, mas de reconhecer aquilo que realmente acrescenta algo à experiência cotidiana.
          </Tx>
        </p>
      </div>
    </div>
  );
}

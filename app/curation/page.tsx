export const metadata = {
  title: "Curadoria",
  description: "Cada escolha carrega um olhar. Qualidade, identidade e coerência estética.",
};

export default function CurationPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Uma seleção com identidade.</h1>
      </header>
      <div className="prose">
        <p>Cada escolha carrega um olhar. Valorizamos produtos que apresentam qualidade, identidade e coerência estética.</p>
        <p>
          Buscamos o equilíbrio entre funcionalidade, materiais, formas e detalhes. Não se trata de
          escolher mais, mas de reconhecer aquilo que realmente acrescenta algo à experiência
          cotidiana.
        </p>
      </div>
    </div>
  );
}

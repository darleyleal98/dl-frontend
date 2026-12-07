export const metadata = {
  title: "Sobre",
  description: "A DL. é a assinatura de um gosto: o de Darley Leal.",
};

export default function AboutPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Sobre</h1>
      </header>
      <div className="prose">
        <p>A DL. é a assinatura de um gosto: o de Darley Leal.</p>
        <p>
          Não é uma loja de variedades. É uma casa pequena, com velas, fragrâncias, decoração e
          vestir masculino escolhidos pelo mesmo critério: detalhe, contenção, calor e permanência.
        </p>
        <p>Poucas coisas. Bem escolhidas.</p>
        <p>
          Este site é uma vitrine de frontend. O catálogo, os preços e os textos de produto são
          demonstrativos.
        </p>
      </div>
    </div>
  );
}

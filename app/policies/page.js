import { returnPolicy } from "@/features/content/policies";

export const metadata = {
  title: "Informações",
  description: "Entregas, trocas, privacidade e pagamento.",
};

export default function PoliciesPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Informações</h1>
      </header>
      <div className="prose">
        <h2 id="shipping">Entregas</h2>
        <p>O prazo e o valor aparecem na etapa de entrega.</p>
        <h2 id="returns">Trocas</h2>
        {returnPolicy.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <h2 id="privacy">Privacidade</h2>
        <p>
          Favoritos, sacola e o nome na conta ficam neste navegador. O número do cartão não é
          guardado.
        </p>
        <h2 id="terms">Termos</h2>
        <p>
          A compra reúne as peças da sacola, o endereço e a forma de pagamento indicados no checkout.
        </p>
        <h2 id="payment">Pagamento</h2>
        <p>
          Cartão de crédito, Pix e boleto.
        </p>
      </div>
    </div>
  );
}

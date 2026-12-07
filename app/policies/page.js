import { returnPolicy } from "@/features/content/policies";

export const metadata = {
  title: "Informações",
  description: "Textos provisórios de entrega, trocas, privacidade e pagamento.",
};

export default function PoliciesPage() {
  return (
    <div className="wrap page">
      <header className="page-intro">
        <h1>Informações</h1>
        <p className="lede">Texto provisório, sem valor comercial ou jurídico.</p>
      </header>
      <div className="prose">
        <h2 id="shipping">Entregas</h2>
        <p>
          A entrega ainda não está integrada. No checkout, o valor de envio é ilustrativo e não
          consulta transportadora.
        </p>
        <h2 id="returns">Trocas</h2>
        {returnPolicy.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
        <h2 id="privacy">Privacidade</h2>
        <p>
          Favoritos, sacola e o nome na conta ficam apenas neste navegador. Não há cadastro em
          servidor. Dados de cartão digitados no checkout não são guardados.
        </p>
        <h2 id="payment">Pagamento</h2>
        <p>
          Cartão, Pix e boleto aparecem só como interface. Nenhum pagamento é autorizado ou
          processado.
        </p>
      </div>
    </div>
  );
}

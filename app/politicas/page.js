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
        <h2 id="entregas">Entregas</h2>
        <p>
          A entrega ainda não está integrada. No checkout, o valor de envio é ilustrativo e não
          consulta transportadora.
        </p>
        <h2 id="trocas">Trocas</h2>
        <p>
          Prazos e condições de troca serão definidos pela marca. Esta página não é uma política
          vigente.
        </p>
        <h2 id="privacidade">Privacidade</h2>
        <p>
          Favoritos, sacola e o nome na conta ficam apenas neste navegador. Não há cadastro em
          servidor. Dados de cartão digitados no checkout não são guardados.
        </p>
        <h2 id="pagamento">Pagamento</h2>
        <p>
          Cartão, Pix e boleto aparecem só como interface. Nenhum pagamento é autorizado ou
          processado.
        </p>
      </div>
    </div>
  );
}

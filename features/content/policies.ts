export type PolicySection = {
  id: string;
  title: string;
  paragraphs: string[];
  items?: string[];
};

export const returnPolicy = [
  "Peça com defeito: a casa cobre a troca ou a devolução do valor.",
  "Peça sem defeito, dentro de 7 dias do recebimento, sem uso e com a etiqueta: devolução do valor.",
  "O valor volta pelo mesmo meio, depois que a peça chega e é conferida.",
];

export const policySections: PolicySection[] = [
  {
    id: "shipping",
    title: "Entregas",
    paragraphs: [
      "O prazo e o valor do frete aparecem na etapa de entrega, antes da confirmação do pedido.",
      "Enviamos para todo o Brasil. Assim que o pedido é despachado, o código de rastreio fica disponível na área da conta.",
      "Em caso de ausência no endereço, a transportadora pode fazer nova tentativa ou deixar o pedido em ponto de retirada, conforme a região.",
    ],
  },
  {
    id: "returns",
    title: "Trocas e devoluções",
    paragraphs: [
      "Queremos que a peça faça sentido no seu cotidiano. Se não fizer, estes são os caminhos:",
    ],
    items: returnPolicy,
  },
  {
    id: "payment",
    title: "Formas de pagamento",
    paragraphs: [
      "Aceitamos cartão de crédito, Pix e boleto.",
      "No cartão, o pagamento é processado de forma segura; o número completo não fica guardado conosco.",
      "No Pix, a confirmação costuma ser imediata. No boleto, a liberação ocorre após a compensação bancária.",
    ],
  },
  {
    id: "privacy",
    title: "Privacidade",
    paragraphs: [
      "Usamos seus dados para identificar a conta, processar pedidos e melhorar a experiência na loja.",
      "Favoritos e sacola podem ficar neste navegador. Dados da conta e dos pedidos ficam associados ao seu cadastro.",
      "Não vendemos seus dados. Você pode pedir a exclusão da conta quando quiser; pedidos em andamento seguem o fluxo até a conclusão.",
    ],
  },
  {
    id: "terms",
    title: "Termos",
    paragraphs: [
      "Ao finalizar a compra, você confirma as peças da sacola, o endereço e a forma de pagamento indicados no checkout.",
      "Preços, prazos e disponibilidade valem no momento da confirmação do pedido.",
      "Em caso de divergência ou dúvida, fale conosco pelo Contato — respondemos com o mesmo cuidado da seleção.",
    ],
  },
];

export const policyNav = policySections.map(({ id, title }) => ({ id, title }));

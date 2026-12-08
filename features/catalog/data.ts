/**
 * Catálogo demonstrativo.
 * Nomes, textos e preços são ilustrativos — não são oferta da marca.
 * Para incluir uma peça, acrescente um objeto neste array.
 */
import type { Category, Product, Variant } from "@/features/catalog/types";

function slugify(value: string) {
  return String(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function matrix(
  groups: { name: string; values: string[] }[],
  price: number,
  stockOf: Record<string, number>,
  compareAt: number | null = null
): Variant[] {
  const combos = groups.reduce<Record<string, string>[]>((acc, group) => {
    if (!acc.length) return group.values.map((value) => ({ [group.name]: value }));
    return acc.flatMap((base) =>
      group.values.map((value) => ({ ...base, [group.name]: value }))
    );
  }, []);

  return combos.map((options) => {
    const id = Object.values(options).map(slugify).join("-");
    return {
      id,
      options,
      price,
      compareAt,
      stock: stockOf[id] ?? 0,
    };
  });
}

function apparel(
  colors: string[],
  sizes: string[],
  price: number,
  stockOf: Record<string, number>,
  compareAt: number | null = null
) {
  return matrix(
    [
      { name: "Cor", values: colors },
      { name: "Tamanho", values: sizes },
    ],
    price,
    stockOf,
    compareAt
  );
}

// A ordem deste array é a ordem de exibição no menu, no rodapé e na home.
export const categories: Category[] = [
  {
    slug: "casa-velas",
    line: "casa",
    lineLabel: "Casa",
    eyebrow: "Linha Casa",
    name: "Velas",
    nav: "Velas",
    description: "Cera vegetal, em vidro ou cerâmica.",
    image: "/images/hero-casa.jpg",
    imageAlt: "Vela em vidro sobre linho, com luz lateral",
    filters: [{ key: "volume", label: "Volume" }],
  },
  {
    slug: "casa-fragrancias",
    line: "casa",
    lineLabel: "Casa",
    eyebrow: "Linha Casa",
    name: "Fragrâncias",
    nav: "Fragrâncias",
    description: "Difusor e aromatizante, para o ar da casa.",
    image: "/images/santal.jpg",
    imageAlt: "Difusor de vidro com varetas, sobre linho",
    filters: [
      { key: "tipo", label: "Tipo" },
      { key: "volume", label: "Volume" },
    ],
  },
  {
    slug: "casa-decoracao",
    line: "casa",
    lineLabel: "Casa",
    eyebrow: "Linha Casa",
    name: "Decoração",
    nav: "Decoração",
    description: "Madeira, pedra, cerâmica e papel.",
    image: "/images/bandeja.jpg",
    imageAlt: "Bandeja de nogueira sobre pedra clara",
    filters: [{ key: "material", label: "Material" }],
  },
  {
    slug: "vestuario",
    line: "vestuario",
    eyebrow: "Linha Vestir",
    name: "Estilo é uma forma de expressão.",
    nav: "Vestir",
    lineLabel: "Vestir",
    description:
      "Mais do que acompanhar tendências, vestir-se é reconhecer aquilo que representa sua personalidade.",
    image: "/images/hero-vestuario.jpg",
    imageAlt: "Punho de camisa de linho",
    filters: [
      { key: "peca", label: "Peça" },
      { key: "cor", label: "Cor" },
      { key: "tamanho", label: "Tamanho" },
    ],
  },
];

export const products: Product[] = [
  {
    id: "amber-wood",
    slug: "amber-wood",
    name: "Amber Wood",
    descriptor: "Vela artesanal",
    category: "casa-velas",
    line: "casa",
    short: "Uma vela para o fim do dia.",
    description:
      "Cera vegetal em vidro transparente. Âmbar e madeira seca. Na primeira queima, deixe a superfície derreter por igual.",
    badge: "Destaque",
    featuredRank: 6,
    images: [
      { src: "/images/amber-wood.jpg", alt: "Vela em vidro com cera clara, sobre papel marfim" },
      { src: "/images/hero-casa.jpg", alt: "A mesma vela sobre linho, com luz natural lateral" },
    ],
    facets: { tipo: "Vela", volume: ["150 ml", "280 ml"] },
    specs: [
      { label: "Materiais", value: "Cera vegetal e pavio de algodão." },
      { label: "Fragrância", value: "Âmbar e madeira seca." },
      { label: "Composição", value: "Cera vegetal, fragrância." },
      { label: "Volume", value: "150 ml ou 280 ml." },
      { label: "Uso", value: "Acender e deixar a superfície derreter por igual na primeira queima." },
      { label: "Cuidados", value: "Não deixar sem supervisão. Apoiar em superfície estável, longe de tecido." },
    ],
    variants: [
      { id: "150-ml", options: { Volume: "150 ml" }, price: 18600, compareAt: null, stock: 6 },
      { id: "280-ml", options: { Volume: "280 ml" }, price: 24800, compareAt: null, stock: 2 },
    ],
    related: ["cedar-resin", "santal", "vetiver"],
  },
  {
    id: "cedar-resin",
    slug: "cedar-resin",
    name: "Cedar Resin",
    descriptor: "Vela artesanal",
    category: "casa-velas",
    line: "casa",
    short: "Cedro e resina. 220 ml.",
    description: "Vidro fosco, tom areia. A fragrância permanece no ambiente depois de apagada.",
    badge: "Novidade",
    featuredRank: 0,
    images: [
      { src: "/images/cedar-resin.jpg", alt: "Vela em vidro fosco sobre pedra clara" },
    ],
    facets: { tipo: "Vela", volume: ["220 ml"] },
    specs: [
      { label: "Materiais", value: "Cera vegetal, pavio de algodão e vidro fosco." },
      { label: "Fragrância", value: "Cedro e resina." },
      { label: "Composição", value: "Cera vegetal, fragrância." },
      { label: "Volume", value: "220 ml." },
      { label: "Uso", value: "Queimar por até duas horas contínuas." },
      { label: "Cuidados", value: "Cortar o pavio antes de acender de novo. Não queimar até o fundo." },
    ],
    variants: [
      { id: "220-ml", options: { Volume: "220 ml" }, price: 16800, compareAt: null, stock: 5 },
    ],
    related: ["amber-wood", "vetiver", "linen-veil"],
  },
  {
    id: "santal",
    slug: "santal",
    name: "Santal",
    descriptor: "Difusor de ambiente",
    category: "casa-fragrancias",
    line: "casa",
    short: "Difusor de ambiente. 100 ml.",
    description: "Varetas em frasco de vidro. Sândalo seco, sem doçura. Virar as varetas quando o aroma baixar.",
    badge: null,
    featuredRank: 3,
    images: [
      { src: "/images/santal.jpg", alt: "Difusor de vidro com varetas, sobre linho" },
    ],
    facets: { tipo: "Difusor", volume: ["100 ml"] },
    specs: [
      { label: "Materiais", value: "Vidro e varetas de fibra." },
      { label: "Fragrância", value: "Sândalo seco." },
      { label: "Composição", value: "Base para difusor e fragrância." },
      { label: "Volume", value: "100 ml." },
      { label: "Uso", value: "Manter as varetas no frasco. Virar para renovar o aroma." },
      { label: "Cuidados", value: "Não ingerir. Manter fora do alcance de crianças e animais." },
    ],
    variants: [
      { id: "100-ml", options: { Volume: "100 ml" }, price: 21000, compareAt: null, stock: 4 },
    ],
    related: ["linen-veil", "amber-wood", "cedar-resin"],
  },
  {
    id: "linen-veil",
    slug: "linen-veil",
    name: "Linen Veil",
    descriptor: "Aromatizante de ambiente",
    category: "casa-fragrancias",
    line: "casa",
    short: "Para tecido e ambiente.",
    description: "Borrifar à distância sobre linho ou no ar da sala. Não aplicar sobre a pele.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/linen-veil.jpg", alt: "Frasco fosco de aromatizante com tampa marfim" },
    ],
    facets: { tipo: "Aromatizante", volume: ["100 ml"] },
    specs: [
      { label: "Materiais", value: "Vidro fosco e tampa fosca." },
      { label: "Fragrância", value: "Linho lavado." },
      { label: "Composição", value: "Álcool de cereais, água e fragrância." },
      { label: "Volume", value: "100 ml." },
      { label: "Uso", value: "Borrifar a cerca de 30 cm de tecido ou no ar." },
      { label: "Cuidados", value: "Não aplicar sobre a pele. Testar o tecido num canto escondido." },
    ],
    variants: [
      { id: "100-ml", options: { Volume: "100 ml" }, price: 12800, compareAt: 14800, stock: 8 },
    ],
    related: ["santal", "amber-wood", "vetiver"],
  },
  {
    id: "vetiver",
    slug: "vetiver",
    name: "Vetiver",
    descriptor: "Vela artesanal",
    category: "casa-velas",
    line: "casa",
    short: "Vela baixa, para a mesa.",
    description: "Recipiente de cerâmica fosca. Vetiver e um fundo seco. Peça baixa, para o centro da mesa.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/vetiver.jpg", alt: "Vela baixa em cerâmica clara, sobre pedra" },
    ],
    facets: { tipo: "Vela", volume: ["90 ml"] },
    specs: [
      { label: "Materiais", value: "Cera vegetal e cerâmica fosca." },
      { label: "Fragrância", value: "Vetiver." },
      { label: "Composição", value: "Cera vegetal, fragrância." },
      { label: "Volume", value: "90 ml." },
      { label: "Uso", value: "Acender em ambiente arejado." },
      { label: "Cuidados", value: "O recipiente esquenta. Não apoiar direto sobre madeira sem proteção." },
    ],
    variants: [
      {
        id: "90-ml",
        options: { Volume: "90 ml" },
        price: 9600,
        compareAt: null,
        stock: null,
        stockMode: "sob_demanda",
        leadDays: 5,
      },
    ],
    related: ["amber-wood", "cedar-resin", "castical-pedra"],
  },
  {
    id: "bandeja-nogueira",
    slug: "bandeja-nogueira",
    name: "Bandeja",
    descriptor: "Nogueira",
    category: "casa-decoracao",
    line: "casa",
    short: "Nogueira, bordas baixas.",
    description: "Uma peça para a mesa. Serve de apoio. Sem outro uso obrigatório.",
    badge: "Destaque",
    featuredRank: 4,
    images: [
      { src: "/images/bandeja.jpg", alt: "Bandeja retangular de nogueira, vazia, sobre pedra" },
    ],
    facets: { material: "Nogueira" },
    specs: [
      { label: "Materiais", value: "Madeira de nogueira." },
      { label: "Dimensões", value: "32 × 18 × 2 cm." },
      { label: "Cuidados", value: "Pano seco. Sem imersão e sem sol direto prolongado." },
    ],
    variants: [
      { id: "unico", options: {}, price: 32000, compareAt: null, stock: 4 },
    ],
    related: ["tigela-areia", "castical-pedra", "caixa-sand"],
  },
  {
    id: "castical-pedra",
    slug: "castical-pedra",
    name: "Castiçal",
    descriptor: "Pedra",
    category: "casa-decoracao",
    line: "casa",
    short: "Pedra, um furo só.",
    description: "Cilindro baixo em pedra fosca. Cabe uma vela de mesa. Superfície sem brilho.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/castical.jpg", alt: "Castiçal cilíndrico de pedra fosca sobre linho" },
    ],
    facets: { material: "Pedra" },
    specs: [
      { label: "Materiais", value: "Pedra fosca." },
      { label: "Dimensões", value: "8 × 8 × 6 cm." },
      { label: "Uso", value: "Para uma vela de diâmetro menor que o furo." },
      { label: "Cuidados", value: "Pano úmido e seco em seguida. Não usar produto ácido." },
    ],
    variants: [
      { id: "unico", options: {}, price: 24000, compareAt: null, stock: 5 },
    ],
    related: ["vetiver", "bandeja-nogueira", "tigela-areia"],
  },
  {
    id: "tigela-areia",
    slug: "tigela-areia",
    name: "Tigela",
    descriptor: "Cerâmica",
    category: "casa-decoracao",
    line: "casa",
    short: "Cerâmica fosca, tom areia.",
    description: "Peça de mesa. Sem esmalte brilhante. Pode ir à mesa ou ficar só como volume.",
    badge: null,
    featuredRank: 2,
    images: [
      { src: "/images/tigela.jpg", alt: "Tigela de cerâmica fosca em tom areia" },
    ],
    facets: { material: "Cerâmica" },
    specs: [
      { label: "Materiais", value: "Cerâmica fosca." },
      { label: "Dimensões", value: "16 × 7 cm." },
      { label: "Cuidados", value: "Lavar à mão. Não vai ao forno nem à máquina." },
    ],
    variants: [
      { id: "unico", options: {}, price: 19000, compareAt: null, stock: 6 },
    ],
    related: ["bandeja-nogueira", "castical-pedra", "caixa-sand"],
  },
  {
    id: "caixa-sand",
    slug: "caixa-sand",
    name: "Caixa",
    descriptor: "Papel",
    category: "casa-decoracao",
    line: "casa",
    short: "Tampa em areia, papel fosco.",
    description: "Caixa de papel texturizado, sem laminação. Para guardar ou para entregar uma peça.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/caixa.jpg", alt: "Caixa fechada de papel fosco em tom areia" },
    ],
    facets: { material: "Papel" },
    specs: [
      { label: "Materiais", value: "Papel texturizado fosco." },
      { label: "Dimensões", value: "20 × 14 × 8 cm." },
      { label: "Cuidados", value: "Manter seca. Não plastificar." },
    ],
    variants: [
      { id: "unico", options: {}, price: 8600, compareAt: null, stock: 9 },
    ],
    related: ["bandeja-nogueira", "tigela-areia", "amber-wood"],
  },
  {
    id: "camisa-linho",
    slug: "camisa-linho",
    name: "Camisa de linho",
    descriptor: "Camisa",
    category: "vestuario",
    line: "vestuario",
    short: "Camisa de linho, corte reto.",
    description:
      "Linho lavado, colarinho baixo, costura aparente na vista. A cor da peça não segue a paleta da etiqueta.",
    badge: "Destaque",
    featuredRank: 5,
    images: [
      { src: "/images/camisa.jpg", alt: "Camisa de linho dobrada, gola à vista" },
      { src: "/images/hero-vestuario.jpg", alt: "Detalhe do punho e da costura do linho" },
    ],
    facets: { peca: "Camisa", cor: ["Marfim", "Marinho"], tamanho: ["P", "M", "G"], material: "Linho" },
    specs: [
      { label: "Materiais", value: "100% linho." },
      { label: "Composição", value: "Linho lavado." },
      { label: "Caimento", value: "Corte reto, colarinho baixo." },
      { label: "Cuidados", value: "Lavar à mão com água fria. Secar à sombra. Passar ainda úmida, se precisar." },
    ],
    variants: apparel(
      ["Marfim", "Marinho"],
      ["P", "M", "G"],
      49000,
      {
        "marfim-p": 4,
        "marfim-m": 5,
        "marfim-g": 2,
        "marinho-p": 3,
        "marinho-m": 2,
        "marinho-g": 0,
      }
    ),
    related: ["camiseta-pima", "calca-la", "lenco-la"],
  },
  {
    id: "camiseta-pima",
    slug: "camiseta-pima",
    name: "Camiseta de algodão",
    descriptor: "Camiseta",
    category: "vestuario",
    line: "vestuario",
    short: "Algodão pima, gola careca.",
    description: "Malha fechada, manga curta, barra reta. Sem estampa.",
    badge: null,
    featuredRank: 1,
    images: [
      { src: "/images/camiseta.jpg", alt: "Camiseta de algodão oliva, dobrada" },
    ],
    facets: { peca: "Camiseta", cor: ["Oliva", "Cinza"], tamanho: ["P", "M", "G"], material: "Algodão" },
    specs: [
      { label: "Materiais", value: "100% algodão pima." },
      { label: "Composição", value: "Malha de algodão." },
      { label: "Caimento", value: "Regular, manga curta, gola careca." },
      { label: "Cuidados", value: "Lavar do avesso, água fria. Não usar alvejante." },
    ],
    variants: apparel(
      ["Oliva", "Cinza"],
      ["P", "M", "G"],
      22000,
      {
        "oliva-p": 4,
        "oliva-m": 3,
        "oliva-g": 0,
        "cinza-p": 5,
        "cinza-m": 4,
        "cinza-g": 2,
      }
    ),
    related: ["camisa-linho", "calca-la", "lenco-la"],
  },
  {
    id: "calca-la",
    slug: "calca-la",
    name: "Calça de lã",
    descriptor: "Calça",
    category: "vestuario",
    line: "vestuario",
    short: "Lã fria, prega única.",
    description: "Caimento reto. Cós com botão e gancho. Cor cinza, fora da paleta da etiqueta.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/calca.jpg", alt: "Calça de lã cinza, dobrada, com a prega à vista" },
    ],
    facets: { peca: "Calça", cor: ["Cinza"], tamanho: ["38", "40", "42", "44"], material: "Lã" },
    specs: [
      { label: "Materiais", value: "100% lã." },
      { label: "Composição", value: "Lã fria." },
      { label: "Caimento", value: "Reto, prega única." },
      { label: "Cuidados", value: "Limpeza a seco. Descansar em cabide entre usos." },
    ],
    variants: apparel(
      ["Cinza"],
      ["38", "40", "42", "44"],
      68000,
      {
        "cinza-38": 3,
        "cinza-40": 4,
        "cinza-42": 2,
        "cinza-44": 0,
      }
    ),
    related: ["camisa-linho", "cinto-couro", "camiseta-pima"],
  },
  {
    id: "cinto-couro",
    slug: "cinto-couro",
    name: "Cinto de couro",
    descriptor: "Cinto",
    category: "vestuario",
    line: "vestuario",
    short: "Couro fosco, fivela pequena.",
    description: "Couro sem brilho. Fivela de metal fosco, pequena em relação à tira.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/cinto.jpg", alt: "Cinto de couro escuro fosco, enrolado sobre linho" },
    ],
    facets: { peca: "Cinto", cor: ["Café"], tamanho: ["85", "90", "95"], material: "Couro" },
    specs: [
      { label: "Materiais", value: "Couro e metal fosco." },
      { label: "Dimensões", value: "Largura de 3 cm. Tamanhos 85, 90 e 95." },
      { label: "Cuidados", value: "Pano seco. Sem graxa brilhante e sem água em excesso." },
    ],
    variants: matrix(
      [{ name: "Tamanho", values: ["85", "90", "95"] }],
      34000,
      { 85: 4, 90: 3, 95: 1 }
    ),
    related: ["calca-la", "camisa-linho", "lenco-la"],
  },
  {
    id: "lenco-la",
    slug: "lenco-la",
    name: "Lenço de lã",
    descriptor: "Lenço",
    category: "vestuario",
    line: "vestuario",
    short: "Lã, para o pescoço ou o bolso.",
    description: "Peça lisa, sem padrão. Borda acabada. Cabe no pescoço ou no bolso do paletó.",
    badge: null,
    featuredRank: 0,
    images: [
      { src: "/images/lenco.jpg", alt: "Lenço de lã marrom dobrado sobre papel marfim" },
    ],
    facets: { peca: "Lenço", cor: ["Nogueira"], tamanho: ["Único"], material: "Lã" },
    specs: [
      { label: "Materiais", value: "100% lã." },
      { label: "Dimensões", value: "40 × 180 cm." },
      { label: "Cuidados", value: "Limpeza a seco. Guardar dobrado, sem peso em cima." },
    ],
    variants: [
      { id: "nogueira", options: { Cor: "Nogueira" }, price: 26000, compareAt: null, stock: 6 },
    ],
    related: ["camisa-linho", "camiseta-pima", "cinto-couro"],
  },
];

# Darley Leal

Frontend de um e-commerce de lifestyle. A loja reúne velas, fragrâncias, decoração e vestuário masculino sob o mesmo critério visual: a identidade da DL., descrita no manual de marca (versão 1.0, novembro de 2026).

Nesta etapa o projeto é só interface. Catálogo, preços, estoque, frete e checkout são demonstrativos. Não há backend, banco, autenticação real, pagamento nem integração com transportadora.

## Tecnologias

| Peça | Uso |
|---|---|
| [Next.js](https://nextjs.org) 15 (App Router) | Rotas, layout, metadados e páginas estáticas |
| React 19 | Interface |
| CSS próprio | Tokens, layout e componentes em `app/globals.css` |
| `localStorage` | Sacola, favoritos, conta, mensagens de contato e escolha de cookies |

Não há biblioteca de componentes, estado global externo nem cliente de API. JavaScript, sem TypeScript. O alias `@/` aponta para a raiz do projeto (`jsconfig.json`).

Imagens em `public/images` são servidas sem otimização (`images.unoptimized` em `next.config.mjs`).

## Pré-requisitos

- [Node.js](https://nodejs.org/) (versão LTS).
- npm, instalado com o Node.js.
- Git.

## Como executar

```bash
git clone https://github.com/darleyleal98/dl-frontend.git
cd dl-frontend
npm install
npm run dev
```

Abra `http://localhost:3000`. O Next.js recompila ao salvar. Sacola e favoritos persistem no navegador entre recarregamentos.

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento. |
| `npm run build` | Gera a versão de produção. |
| `npm run start` | Serve o build. Rode `npm run build` antes. |

A pasta do repositório está descrita em Arquitetura do frontend, abaixo. `app/` fica na raiz, o CSS em `app/globals.css` e a configuração em `next.config.mjs`.

O teste público fica em `https://darleyleal98.github.io/dl-frontend/`. O workflow `.github/workflows/pages.yml` exporta o site estático com `NEXT_PUBLIC_BASE_PATH=/dl-frontend`. Na máquina, `npm run dev` e `npm run build` seguem na raiz, sem esse prefixo. A origem do Pages neste repositório é GitHub Actions.

Os documentos de `docs/` viram PDF e DOCX em `~/Downloads/dl`, com Python 3, `python-docx` e Google Chrome instalados:

```bash
python docs/build_docs.py              # arquitetura, modelo de dados, api e execução
python docs/build_docs.py api          # um documento
python docs/build_edicoes.py           # quatro edições por camada, em subpastas
```

## Documentação

| Documento | Conteúdo |
|---|---|
| `README.md` | A aplicação Next.js: comandos, arquitetura de pastas, rotas, estado, catálogo e interface |
| `docs/arquitetura.md` | Camadas, frontend no repositório, invariantes, arquitetura alvo e convenções |
| `docs/modelo-de-dados.md` | Esquema PostgreSQL de catálogo, contas, pedido e estoque |
| `docs/api.md` | Contratos HTTP, regras de servidor e cobertura de teste exigida |
| `docs/execucao.md` | Etapas de implantação, com critério de aceite e dependências |

São documentos de engenharia: descrevem o sistema, não decisões comerciais, alternativas de fornecedor nem texto de política.

## Arquitetura

Hoje o sistema é uma camada só: o navegador apresenta e guarda o estado de sessão. A arquitetura alvo separa quatro responsabilidades, detalhadas em `docs/arquitetura.md`.

| Camada | Responsabilidade | Hoje |
|---|---|---|
| Frontend | Rotas públicas, apresentação, estado de sessão do navegador | Next.js 15 na raiz |
| API | Preço vigente, estoque, pedido, pagamento, permissão | Não implementada |
| Banco | Persistência e cópia histórica do pedido | Não implementado |
| Serviços externos | Cobrança, imagem, e-mail, cotação de frete | Não integrados |

```
Navegador
  → Next.js (vitrine, sacola local, checkout, admin)
  → HTTPS / JSON
  → FastAPI em api/
  → PostgreSQL
  → object storage, provedor de pagamento, e-mail
```

### Arquitetura do frontend

Organização por funcionalidade, com o App Router por cima. `app/` só declara a rota. O comportamento mora em `features/`.

```
app/                         rotas finas, layout, CSS e estados de página
features/home/               carrossel de abertura e seus slides
features/catalog/            data.js, queries.js, grade, card e modal de filtros
features/product/            página da peça
features/cart/               sacola
features/checkout/           etapas, modelos, serviços, resumo e ação que recalcula o preço
features/search/             painel de busca do cabeçalho e ação que abre /search
features/account/            entrada e conta neste navegador
features/contact/            mensagem local
features/content/            políticas e cartas da marca
features/shell/              cabeçalho, rodapé, aviso de cookies, logotipo, ícones e useStore
shared/format.js             preço, estoque, totais e amostras de cor
shared/asset.js              prefixo das fotos na exportação estática
public/images/               fotografias do catálogo
```

Página em `app/` é Server Component. Interação (sacola, favoritos, filtros, abas, formulários) é Client Component. Busca, contato, conta e checkout validam no navegador:

| Função | Arquivo | O que faz |
|---|---|---|
| `searchPath` | `features/search/actions.js` | Abre `/search?q=` |
| `registerMessage` | `features/contact/actions.js` | Valida nome, e-mail e mensagem |
| `saveAccount` | `features/account/actions.js` | Valida e-mail e senha. A senha não é gravada |
| `registerOrder` | `features/checkout/actions.js` | Valida comprador, endereço, entrega e forma de pagamento, recota o frete e ignora preço vindo do cliente |

Sacola, favoritos, conta e mensagens continuam no `localStorage`. A ação não grava no servidor. O número do cartão fica no estado da etapa e não segue no pedido.

As páginas não leem `features/catalog/data.js` direto. Passam por `features/catalog/queries.js`. Numa integração futura, o corpo dessas funções passa a chamar a API e a assinatura permanece:

- `getCategories`, `getCategory`
- `getProducts`, `getProduct` (por slug), `getProductById`, `getProductsByCategory`
- `getFeatured`, `getRelated`
- `filterProducts`, `sortProducts`, `searchProducts`
- `priceOf`, `entryVariant`, `facetOptions`, `canBuy`, `isOnDemand`

`features/shell/providers.js` guarda a sacola e os favoritos e expõe `useStore()`. A sacola resolve a peça por `id`, não pelo slug da URL.

### Rotas

Pastas e segmentos de `app/` ficam em inglês. O texto da tela continua em português.

| Rota | O que faz |
|---|---|
| `/` | Home: hero, linhas, texto institucional, seleção e faixa de cotidiano |
| `/house` | Hub da linha casa (velas, fragrâncias e decoração) |
| `/category/[slug]` | Listagem com modal de ordenação e filtros, grade ou lista e carregamento progressivo |
| `/product/[slug]` | Galeria, variações abertas por clique, quantidade, detalhes e peças próximas |
| `/search?q=` | Resultado em grade do termo buscado no cabeçalho |
| `/favorites` | Peças guardadas neste navegador |
| `/cart` | Quantidades, remoção, subtotal, frete e total |
| `/checkout` | Quatro etapas: comprador, endereço, entrega e pagamento |
| `/account` | E-mail, senha e entrada por Google, Outlook ou Apple. A entrada válida abre a home. A primeira entrada mostra a carta de boas-vindas ou de cadastro. Sem sessão, a tela omite busca, conta, favoritos, sacola e o rodapé. A senha não fica no navegador |
| `/about` | Apresentação da marca e os quatro princípios |
| `/curation` | Texto da curadoria |
| `/contact` | Formulário que não envia para servidor |
| `/policies` | Entregas, trocas, privacidade e pagamento |

`app/loading.js`, `app/error.js` e `app/not-found.js` cobrem carregamento, erro e página inexistente.

### Estado no navegador

| Chave | Conteúdo |
|---|---|
| `dl-cart` | `{ productId, variantId, qty }` |
| `dl-favorites` | ids de produto |
| `dl-conta` | e-mail, papel `cliente` e, quando houver, `provider` e nome. A senha não entra nesta chave |
| `dl-mensagens` | até 20 mensagens de contato |
| `dl-cookies` | `{ medicao, em }`, a escolha feita no aviso |

Preços ficam em centavos. Na sacola, o frete ilustrativo é fixo (`ILLUSTRATIVE_SHIPPING_CENTS` em `shared/format.js`) e entra no total quando há itens. No checkout, o resumo guarda linhas, quantidades, subtotal, frete e total. O frete fica em branco até a modalidade. A cotação local devolve uma modalidade, Padrão, a R$ 32,00 em 5 dias, somados aos dias de feitura. Estoque é por variante: `unidade` (número em `stock`) ou `sob_demanda` (`leadDays`, sem baixa de estoque). A vela Vetiver usa encomenda de 5 dias.

O checkout separa comprador, endereço, entrega, pagamento e resumo. As regras ficam em `validate.js` e `summary.js`. CEP, frete e pagamento passam por `services.js`, nas rotas `serviceRoutes`. Com `shipping` vazio, a cotação é local. Com `payment` vazio, `submitPayment` não é chamado. O CEP usa o modelo `serviceRoutes.postalCode`. Ao concluir, a sacola é limpa e a mesma tela mostra o pedido, a entrega e o agradecimento. Se o endpoint de pagamento responde, a confirmação inclui o código Pix ou o boleto devolvido.

`id` e `slug` são campos distintos. A URL pública usa o slug. A sacola e os favoritos usam o id. Hoje os dois valores coincidem no catálogo local.

## Catálogo

Quatro categorias em `features/catalog/data.js`, nesta ordem:

- `casa-velas` — velas em vidro e em cerâmica
- `casa-fragrancias` — difusor e aromatizante
- `casa-decoracao` — peças de madeira, pedra, cerâmica e papel
- `vestuario` — peças e acessórios masculinos

A ordem do array `categories` é a ordem de exibição no menu, no rodapé e na home. Numa integração futura ela vem da API, no campo `position` de `categories`, e nenhuma tela mantém lista fixa de categorias. "Objeto" não é rótulo da marca: a categoria chama-se decoração e cada peça usa a matéria como descritor.

Casa e vestuário são linhas (`line`), não submarcas. Para incluir uma peça, acrescente um objeto ao array `products` com `id`, `slug`, `name`, `descriptor`, `category`, `line`, textos, `images`, `facets`, `specs`, `variants` e `related`. `badge` e `featuredRank` controlam novidade, destaque e a ordenação padrão. Variações de roupa podem usar `apparel()` (cor × tamanho) ou `matrix()`.

Texto de apoio é curto: `description` de categoria tem no máximo duas frases; `short` de peça, uma. Quando falta espaço para um detalhe, ele vai para `specs` ou para a descrição da peça, não para a linha de apoio.

Cada categoria tem quatro rótulos, com funções distintas: `nav` no menu e no rodapé, `eyebrow` acima do título, `name` no título da listagem e nos metadados, e `description` na linha de apoio. Vestuário usa `Guarda-roupa` e `Seleção para homens`, para o nome da linha não voltar três vezes na mesma tela.

Filtros de cada categoria estão em `categories[].filters` e leem `product.facets`. A busca considera nome, descritor, textos, categoria e características.

Nomes, preços e descrições são ilustrativos. Não são oferta comercial da marca.

## Interface e marca

Tokens em `:root` de `app/globals.css`:

| Token | HEX | Papel |
|---|---|---|
| `--ivory` | `#F3EBDD` | Fundo |
| `--sand` | `#D9C6AB` | Faixa de apoio |
| `--espresso` | `#3C3028` | Texto e monograma |
| `--walnut` | `#795B43` | Texto secundário e nome |
| `--camel` | `#B58C65` | Ponto, filete e foco — nunca texto corrido |

A tipografia de tela é Jost (Google Fonts), alternativa prevista no manual enquanto a Futura PT não tem licença web. Jost não entra no desenho do monograma.

O logotipo em `features/shell/components/Logo.js` tem três variantes: `principal`, `horizontal` (cabeçalho) e `monogram` (rodapé). O SVG é uma reconstrução. O vetor oficial ainda é pendência do manual.

Ícones de busca, conta, favoritos e sacola são função da loja, não elementos da marca. Cores de roupa (marinho, oliva, cinza e outras em `colorSwatches`) ficam fora da paleta institucional.

Layout mobile first. A navegação de desktop entra a partir de 900 px. Largura máxima do conteúdo: 1120 px.

A tela mostra só o que está em uso. Ordenação e filtros moram juntos num modal, aberto pelo botão `Filtros`, que leva o ícone de ordenação e soma quantos critérios estão ativos. O modal é `features/catalog/components/FilterSheet.js`, entra pela direita, traz `Ordenar`, `Preço` e os grupos da categoria, e fecha por Esc, pelo X, pelo fundo ou pelo botão que diz quantas peças restam. Ao fechar, o foco volta ao botão `Filtros`. Grade e lista são dois ícones. Cor, tamanho e volume vivem dentro da peça: cada opção é uma linha com o valor atual, e as alternativas aparecem ao clicar. Variação com um único valor não vira controle. A listagem não conta peças na barra: a quantidade aparece dentro da peça, no seletor que acompanha o botão da sacola.

A home abre com um carrossel de quatro imagens que alterna casa e vestuário, definido em `features/home/slides.js`. Cada imagem leva à categoria correspondente, a linha aparece num rótulo abaixo da foto, e os controles são dois pontos de filete e duas setas que surgem no ponteiro ou no foco. A troca automática acontece a cada 6 s, para quando o ponteiro ou o foco entra no carrossel e não roda com `prefers-reduced-motion: reduce`. No celular, arrastar troca a imagem. Abaixo do carrossel ficam os acessos Casa e Vestir, a grade de categorias, o texto institucional, a seleção e uma faixa com três fotografias do cotidiano.

A busca é uma só, a do cabeçalho, em `features/search/components/SearchPanel.js`. Abre com a loja inteira à vista e vai estreitando a lista conforme a pessoa digita. O botão `Filtros` dela abre o mesmo modal da listagem, com ordenação, faixa de preço e categoria. `Ver em página` aparece quando há texto e leva a `/search`, que continua servindo para link e para ver em grade.

O rodapé tem quatro grupos: Explorar, Minha conta, A marca e Atendimento. No celular ficam em duas colunas; a partir de 900 px, em quatro. Um filete separa a base. Nela, o ícone do Instagram fica à esquerda, seguido do monograma e do ano, em tipo menor. O endereço fica em `features/shell/social.js`. À direita ficam Privacidade, Termos e Cookies. Cookies reabre o aviso.

As cartas ficam em `features/content/letters.js`. A primeira entrada abre a de boas-vindas ou a de cadastro na home. A recuperação de senha mostra a carta no próprio formulário. Ao concluir o checkout, a tela mostra o pedido, a entrega e o agradecimento. Nenhuma carta é enviada.

O aviso de cookies abre no primeiro login, quando ainda não há escolha em `dl-cookies`, e pelo link Cookies do rodapé. É uma faixa fixa no pé da tela, em espresso sobre marfim, com `Continuar sem aceitar`, `Preferências` e `Aceitar`. Em preferências, os necessários ficam marcados e travados; a medição de uso é opcional. A escolha vai para `dl-cookies` e o aviso não volta sozinho.

## Escopo desta etapa

O código atual é só o frontend. Banco, pagamento, frete real, painel e processamento de pedido ainda não existem. `features/catalog/queries.js` e `useStore()` são a costura prevista para essa evolução.

A camada seguinte está especificada em `docs/`: arquitetura alvo, esquema do banco, contratos de API e etapas de implantação. As edições em PDF e DOCX ficam em `~/Downloads/dl`: os quatro documentos na raiz dessa pasta, e a separação por camada em `api-backend`, `bd`, `frontend` e `app-mobile-android`. Não há Markdown nessa pasta.

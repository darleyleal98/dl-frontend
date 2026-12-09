# Arquitetura

Documento de engenharia da loja Darley Leal. Descreve o sistema que está no repositório e o sistema alvo, em termos verificáveis. Decisões comerciais, alternativas de fornecedor e textos de política não entram aqui.

Documentos relacionados: `modelo-de-dados.md`, `api.md` e `execucao.md`. O `README.md` da raiz descreve a aplicação Next.js em detalhe operacional.

## 1. Camadas

| Camada | Responsabilidade | Hoje |
|---|---|---|
| Frontend | Rotas públicas, apresentação, estado de sessão do navegador | Next.js 15 na raiz |
| API | Preço vigente, estoque, pedido, pagamento, permissão | Não implementada |
| Banco | Persistência e cópia histórica do pedido | Não implementado |
| Serviços externos | Cobrança, armazenamento de imagem, e-mail transacional, cotação de frete | Não integrados |

O valor cobrado nunca vem do navegador. A apresentação é responsabilidade exclusiva do frontend.

## 2. Frontend no repositório

Next.js 15 com App Router, React 19, TypeScript, CSS próprio em `app/globals.css`. Sem biblioteca de componentes, sem estado global externo, sem cliente HTTP. O alias `@/` aponta para a raiz (`tsconfig.json`). Imagens em `public/images` são servidas sem otimização (`images.unoptimized`).

A organização é por funcionalidade. `app/` declara rota, metadados e fronteiras de erro. O comportamento mora em `features/`.

```
app/                       rotas, metadados, loading, erro, 404
features/home/             carrossel de abertura e seus slides
features/catalog/          data.ts, queries.ts, grade e card
features/product/          página da peça
features/cart/             sacola
features/checkout/         etapas, modelos, serviços, resumo e ação que recalcula o preço
features/search/           painel de busca do cabeçalho e ação que abre /search
features/account/          entrada e conta neste navegador
features/contact/          mensagem local
features/content/          políticas e cartas da marca
features/shell/            cabeçalho, rodapé, aviso de cookies, logotipo, ícones, providers
shared/format.ts           preço, estoque, totais, amostras de cor
shared/asset.ts            prefixo das fotos na exportação estática
public/images/             fotografias do catálogo
```

Classificação dos módulos:

| Tipo | Onde | Critério |
|---|---|---|
| Server Component | páginas em `app/` | leitura de catálogo e composição de tela |
| Client Component | `features/*/components` com `"use client"` | interação, estado de sessão, `localStorage` |
| Validação | `features/*/actions.ts` | busca, contato, conta e checkout, executados no navegador |

Funções existentes: `searchPath` (abre `/search?q=`), `registerMessage`, `saveAccount` e `registerOrder`. `saveAccount` valida e-mail e senha, aceita `provider` opcional em `google`, `outlook` ou `apple` e devolve papel `cliente`. A tela grava `dl-conta` e abre `/`. A senha não entra na resposta nem em `dl-conta`. Não abre sessão no provedor. `registerOrder` valida comprador, endereço, entrega e a forma de pagamento, relê cada variante por `id`, recota o frete, ignora preço vindo do cliente, limita quantidade ao saldo no modo unidade e não recebe nem devolve dado de cartão.

O estado do checkout fica num objeto com `buyer`, `address`, `delivery` e `payment`. O resumo é derivado em `summary.ts`. Máscaras ficam em `masks.ts`. Regras ficam em `validate.ts`. `services.ts` concentra CEP, cotação e pagamento em `serviceRoutes`. `postalCode` é um modelo de URL. `shipping` vazio usa a cotação local: modalidade Padrão, R$ 32,00, 5 dias, somados a `leadDays`. `payment` vazio faz `submitPayment` retornar `null`. Com a rota preenchida, o corpo enviado traz `method` e, no cartão, `card`. A resposta usada na tela é `{ method, code, line, url }`. A tela percorre comprador, endereço, entrega e pagamento e conserva os campos ao voltar.

Rotas: `/`, `/house`, `/category/[slug]`, `/product/[slug]`, `/search`, `/favorites`, `/cart`, `/checkout`, `/account`, `/about`, `/curation`, `/contact`, `/policies`. Os segmentos ficam em inglês. O texto renderizado fica em português.

`AuthGate` exige sessão (`dl-tokens` + `dl-conta`) em todas as rotas, exceto `/account`. Sem sessão, o navegador vai para `/account`. Com sessão válida, a entrada abre a home. Sessão expirada ou `401` limpa o armazenamento e devolve à tela de login.

Catálogo local: 14 peças em `features/catalog/data.ts`, quatro categorias, preços em centavos, frete ilustrativo fixo de R$ 32,00 (`ILLUSTRATIVE_SHIPPING_CENTS`). A vela Vetiver usa `stock_mode` sob demanda com 5 dias de feitura.

Estado no navegador:

| Chave | Conteúdo |
|---|---|
| `dl-cart` | `{ productId, variantId, qty }` |
| `dl-favorites` | ids de produto |
| `dl-conta` | e-mail e papel `cliente`; `provider` e nome quando existirem. Sem senha |
| `dl-mensagens` | até 20 mensagens de contato |
| `dl-cookies` | `{ medicao, em }` |

Não há cookie de terceiro, rastreador de publicidade nem ferramenta de medição ligada. O aviso abre no primeiro login, quando `dl-cookies` ainda não existe, e pelo link Cookies do rodapé. O primeiro cadastro mostra na home a carta de confirmação. Pedido, entrega e agradecimento aparecem na própria tela. Nenhuma carta é enviada. A conta autentica via API (`/auth/login`, `/auth/register`, `/auth/firebase`, `/auth/forgot-password`, `/auth/reset-password`) e grava tokens em `dl-tokens`. O contato ainda não envia. O pagamento só parte quando `serviceRoutes.payment` está preenchido.

## 3. Invariantes

1. `features/catalog/queries.ts` é a única leitura de catálogo usada pelas páginas. A troca de fonte de dados acontece dentro dessas funções, com a assinatura preservada.
2. `id` e `slug` são campos distintos. URL pública usa `slug`; sacola e favoritos resolvem por `id`.
3. Preço, estoque, frete cobrado e status de pagamento são confirmados no servidor.
4. O pedido guarda cópia de nome, rótulo de variante e valores do instante da compra.
5. Dado de cartão não transita pela API da loja.
6. PostgreSQL é a única fonte de verdade persistente.
7. Toda etapa de implantação termina com o sistema utilizável.

## 4. Arquitetura alvo

A aplicação Next permanece na raiz. A API nasce em `api/`, no mesmo repositório. PostgreSQL sobe por Docker em desenvolvimento.

```
app/                       rotas do Next.js
features/                  uma pasta por função da loja
features/catalog/queries.ts    passa a consumir a API
api/
  app/main.py
  app/api/                 rotas HTTP
  app/services/            preço, estoque, pedido, pagamento
  app/models/              tabelas
  app/schemas/             entrada e saída
  alembic/                 migrações
  tests/
  seed/catalog.json        carga inicial do catálogo
docker-compose.yml         PostgreSQL local
```

Pilha da API: FastAPI, Pydantic, SQLAlchemy, Alembic e Pytest. Imagens de produto em object storage; o banco guarda URL e texto alternativo.

Fluxo de requisição:

```
Navegador
  → Next.js (vitrine, sacola local, checkout, admin)
  → HTTPS / JSON
  → FastAPI
  → PostgreSQL
  → object storage, provedor de pagamento, e-mail
```

Ambientes: desenvolvimento, homologação e produção, com banco e credenciais separados. Segredos apenas em variável de ambiente. Nenhuma chave privada no frontend; o navegador recebe no máximo a chave pública do provedor de pagamento. Origem CORS declarada por ambiente, `http://localhost:3000` em desenvolvimento.

O painel administrativo é um grupo de rotas `/admin` na própria aplicação Next, com os mesmos tokens visuais da vitrine.

## 5. Convenções de interface

Tokens em `:root` de `app/globals.css`:

| Nome | HEX | Uso |
|---|---|---|
| Ivory | `#F3EBDD` | Fundo |
| Sand | `#D9C6AB` | Faixa de apoio |
| Espresso | `#3C3028` | Texto e monograma |
| Walnut | `#795B43` | Texto secundário |
| Camel | `#B58C65` | Ponto, filete e foco; nunca texto corrido |

Tipografia de tela: Jost, carregada como fonte variável. O monograma em `features/shell/components/Logo.tsx` é o contorno do manual, Futura Medium redesenhada, letras espresso e ponto camel, com três variantes: `horizontal`, `principal` e `monogram`.

Ícones de busca, conta, favoritos, sacola, grade, lista e redes seguem um único traço: grade de 24, traço de 1,25, extremidades arredondadas, alvo de toque de 44 px. Cores de produto (`colorSwatches` em `shared/format.ts`) descrevem a peça e ficam fora da paleta institucional.

Movimento: a abertura da home é um carrossel de quatro imagens, com troca automática a cada 6 s, pausa no ponteiro e no foco, e nenhuma animação sob `prefers-reduced-motion: reduce`. Nenhuma outra tela anima conteúdo.

Microcópia: português, frase curta, sem exclamação, sem superlativo, sem emoji. Unidades em caixa baixa com espaço (`150 ml`, `180 g`). A tela mostra apenas controles em uso: ordenação e filtros abrem num único diálogo modal, acionado pelo botão `Filtros`; variações abrem por clique; variação de valor único não vira controle; e a busca é única, no cabeçalho.

Layout mobile first. Navegação de desktop a partir de 900 px. Largura máxima de conteúdo de 1120 px.

## 6. Acessibilidade

Controles com rótulo textual ou `aria-label`, estado em `aria-expanded`, `aria-pressed` e `aria-current`, erro associado ao campo, foco visível em Camel, link de salto para o conteúdo e fechamento por Escape nas camadas sobrepostas. Contraste de texto em Espresso ou Walnut sobre Ivory.

O diálogo de filtros usa `role="dialog"`, `aria-modal="true"`, foco inicial no botão de fechar, ciclo de Tab contido no painel, Escape tratado no próprio painel e devolução do foco ao botão de origem. Camadas sobrepostas fecham uma por vez.

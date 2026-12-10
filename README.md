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

Não há biblioteca de componentes, estado global externo nem cliente de API. A linguagem é TypeScript. O alias `@/` aponta para a raiz do projeto (`tsconfig.json`).

Imagens em `public/images` são servidas sem otimização (`images.unoptimized` em `next.config.ts`).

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
| `npm run test` | Roda os testes de unidade e os de `shared/security.ts`. |

A pasta do repositório está descrita em Arquitetura do frontend, abaixo. `app/` fica na raiz, o CSS em `app/globals.css` e a configuração em `next.config.ts`.

O site público fica em `https://dl-frontend-xi.vercel.app` (Vercel, a cada push em `main`). Há espelho em `https://darleyleal98.github.io/dl-frontend/` via `.github/workflows/pages.yml` com `NEXT_PUBLIC_BASE_PATH=/dl-frontend` e API em `https://dl-backend-je3n.onrender.com/api/v1`. Na máquina, `npm run dev` e `npm run build` seguem na raiz, sem esse prefixo.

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
| `docs/security/FRONTEND_SECURITY.md` | Segurança do frontend: controles, testes, riscos e checklist de publicação |

São documentos de engenharia: descrevem o sistema, não decisões comerciais, alternativas de fornecedor nem texto de política.

## Arquitetura

Hoje o sistema é uma camada só: o navegador apresenta e guarda o estado de sessão. A arquitetura alvo separa quatro responsabilidades, detalhadas em `docs/arquitetura.md`.

| Camada | Responsabilidade | Hoje |
|---|---|---|
| Frontend | Home e vitrine abertas, login em `/account` para favorito e checkout, estado no navegador | Next.js 15 na raiz |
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
features/home/               carrossel de abertura, blocos publicados e carta
features/catalog/            data.ts, queries.ts, grade, card e modal de filtros
features/product/            página da peça
features/cart/               sacola
features/checkout/           etapas, modelos, serviços, resumo e ação que recalcula o preço
features/search/             painel de busca do cabeçalho e ação que abre /search
features/account/            entrada e conta neste navegador
features/admin/              blocos da home: lista, ordem, publicação e imagem
features/contact/            mensagem local
features/content/            políticas e cartas da marca
features/shell/              cabeçalho, rodapé, aviso de cookies, logotipo, ícones e useStore
shared/format.ts             preço, estoque, totais e amostras de cor
shared/asset.ts              prefixo das fotos na exportação estática
public/images/               fotografias do catálogo
```

Página em `app/` é Server Component. Interação (sacola, favoritos, filtros, abas, formulários) é Client Component. Busca, contato, conta e checkout validam no navegador:

| Função | Arquivo | O que faz |
|---|---|---|
| `searchPath` | `features/search/actions.ts` | Abre `/search?q=` |
| `registerMessage` | `features/contact/actions.ts` | Valida nome, e-mail e mensagem |
| `saveAccount` | `features/account/actions.ts` | Valida e-mail e senha. A senha não é gravada |
| `registerOrder` | `features/checkout/actions.ts` | Valida comprador, endereço, entrega e forma de pagamento, recota o frete e ignora preço vindo do cliente |

Sacola, favoritos, conta, refresh token e mensagens ficam no `localStorage`. O access token fica só em memória. A home e a vitrine abrem sem sessão. `AuthGate` exige `dl-tokens` (só `refresh_token`) e `dl-conta` em `/favorites`, `/checkout` e `/admin`. Ao abrir o site com refresh token guardado, `restoreSession` chama `POST /auth/refresh` e grava os dois tokens novos e o `user` da resposta. Se a API recusar o refresh, os tokens são apagados e a rota fechada abre o login. Falha de rede, 429 ou 5xx mantêm a sessão. Com a sessão gravada, Favoritos e Sacola abrem as próprias telas. Sem sessão, o coração e o Continuar da sacola abrem `/account?next=` e, depois da entrada, devolvem à rota pedida. O link Conta abre `/account` sem o formulário. O número, a validade e o código do cartão ficam no estado da etapa. `submitPayment` envia só o método, e só para uma URL `https`. O pedido não leva dado de cartão.

A conta e o painel chamam a API. O JSON passa por `apiFetch` e o arquivo por `apiUpload`, ambos em `shared/api/client.ts`. A base vem de `NEXT_PUBLIC_API_BASE_URL` e, em produção, precisa ser `https`. O caminho é relativo. Toda chamada autenticada leva `Authorization: Bearer <access_token>`. Em 401, `refreshAccessToken` faz uma única renovação por vez, compartilhada entre chamadas e, com `navigator.locks`, entre abas, e a chamada original se repete uma vez. O login com Google envia só `{ id_token }` para `POST /auth/firebase` e usa o `user` da resposta na tela. Sair chama `POST /auth/logout` com o Bearer no cabeçalho e `{ refresh_token }` no corpo, apaga os tokens e encerra o Firebase Auth. Na Vercel, sem exportação estática, a resposta leva os cabeçalhos definidos em `shared/security.ts`.

| Endpoint | Função | Chamada em |
|---|---|---|
| `POST /auth/login` | `login` | `features/account/actions.ts` |
| `POST /auth/register` | `register` | `features/account/actions.ts` |
| `POST /auth/firebase` | `sessionFromFirebase` | `features/account/google.ts` |
| `POST /auth/refresh` | `refreshAccessToken` | `shared/api/client.ts`, ao abrir o site e ao receber 401 |
| `POST /auth/logout` | `logoutRemote` | `features/account/components/AccountView.tsx` |
| `POST /auth/forgot-password` | `forgotPassword` | `features/account/actions.ts` |
| `POST /auth/reset-password` | `resetPassword` | `features/account/actions.ts` |
| `GET /me` | `fetchMe` | `features/account/components/AuthGate.tsx`, `features/admin/components/AdminView.tsx` |
| `GET /home` | `fetchPublicHome` | `features/home/components/PublicHome.tsx` |
| `GET /admin/home/sections` | `fetchHomeSections` | `features/admin/components/LayoutBoard.tsx` |
| `POST /admin/home/sections` | `createHomeSection`, `duplicateHomeSection` | `features/admin/components/LayoutBoard.tsx` |
| `PATCH /admin/home/sections/{id}` | `patchHomeSection` | `features/admin/components/LayoutBoard.tsx` |
| `PATCH /admin/home/reorder` | `reorderHomeSections` | `features/admin/components/LayoutBoard.tsx` |
| `GET /admin/products`, `/admin/categories`, `/admin/collections` | `fetchAdminOptions` | `features/admin/components/SectionEditor.tsx` |
| `POST /admin/media/upload?folder=home` | `uploadMedia` | `features/admin/components/SectionEditor.tsx` |

As funções da conta ficam em `features/account/api.ts`. Os blocos da home e o envio de imagem ficam em `features/admin/api.ts`. O CEP consulta o ViaCEP por `serviceRoutes.postalCode`. A lista do site e do app, lado a lado, está em `docs/api.md`, seção 7.

As páginas não leem `features/catalog/data.ts` direto. Passam por `features/catalog/queries.ts`. Numa integração futura, o corpo dessas funções passa a chamar a API e a assinatura permanece:

- `getCategories`, `getCategory`
- `getProducts`, `getProduct` (por slug), `getProductById`, `getProductsByCategory`
- `getFeatured`, `getRelated`
- `filterProducts`, `sortProducts`, `searchProducts`
- `priceOf`, `entryVariant`, `facetOptions`, `canBuy`, `isOnDemand`

`features/shell/providers.tsx` guarda a sacola e os favoritos e expõe `useStore()`. A sacola resolve a peça por `id`, não pelo slug da URL.

### Rotas

Pastas e segmentos de `app/` ficam em inglês. O texto da tela continua em português.

| Rota | O que faz |
|---|---|
| `/` | Home. Com seções publicadas em `GET /home`, os blocos da API substituem a composição estática. Sem seções, ou se a leitura falha, ficam o carrossel, as linhas, o texto, a seleção e a faixa. A carta permanece |
| `/house` | Hub da linha casa (velas, fragrâncias e decoração) |
| `/category/[slug]` | Listagem com modal de ordenação e filtros, grade ou lista e carregamento progressivo |
| `/product/[slug]` | Galeria, variações abertas por clique, quantidade, detalhes e peças próximas |
| `/search?q=` | Resultado em grade do termo buscado no cabeçalho |
| `/favorites` | Peças guardadas neste navegador. Sem sessão, abre o login |
| `/cart` | Quantidades, remoção, subtotal, frete e total. Continuar sem sessão abre o login |
| `/checkout` | Quatro etapas: comprador, endereço, entrega e pagamento. Exige sessão |
| `/account` | Informações da conta. Com sessão, mostra nome e e-mail. Sem sessão, abre a mesma tela, sem o formulário. O formulário, com e-mail/senha ou Google, só aparece com `next`. No Firebase Auth, o provedor Google precisa estar ligado e o domínio da Vercel (`dl-frontend-xi.vercel.app`) precisa estar em Domínios autorizados. O site e a API usam o mesmo projeto Firebase (`darleyleal`), e a origem da Vercel precisa estar em `CORS_ORIGINS` da API. Erro do Google: 401 pede para entrar de novo, 403 e 409 mostram a mensagem da API, 409 oferece entrar com e-mail, 429 pede para aguardar e 503 pede para tentar mais tarde. Entrada válida segue `next` ou abre a home. A senha não fica no navegador |
| `/preferences` | Informações da conta, Aparência e Idioma na mesma tela |
| `/preferences/appearance` | Claro e escuro. Grava `dl-theme` |
| `/preferences/language` | Português ou English. Grava `dl-language` e troca o texto da interface |
| `/about` | Apresentação da marca e os quatro princípios |
| `/curation` | Texto da curadoria |
| `/contact` | Formulário que não envia para servidor |
| `/policies` | Entregas, trocas, privacidade e pagamento |
| `/admin` | Lista, cria, edita, reordena, publica, agenda e arquiva os blocos da home. A ordem vai em `PATCH /admin/home/reorder`. A imagem vai em `POST /admin/media/upload?folder=home`. Sem sessão, com 401 ou 403, ou sem papel `admin` ou `superadmin`, a rota abre `/account` |

`app/loading.tsx`, `app/error.tsx` e `app/not-found.tsx` cobrem carregamento, erro e página inexistente.

### Estado no navegador

| Chave | Conteúdo |
|---|---|
| `dl-cart` | `{ productId, variantId, qty }` |
| `dl-favorites` | ids de produto |
| `dl-conta` | e-mail, papel (`cliente` quando a API envia `customer`; nos demais, o papel recebido) e, quando houver, `provider` e nome. A senha não entra nesta chave |
| `dl-mensagens` | até 20 mensagens de contato |
| `dl-cookies` | `{ medicao, em }`, a escolha feita no aviso |
| `dl-theme` | `light` ou `dark` |
| `dl-language` | `pt` ou `en`. A escolha troca o texto da interface |
| `dl-layout` | Ordem do menu, quando já existe neste navegador. Sem a chave, o cabeçalho usa `features/shell/layout.ts` |

Preços ficam em centavos. Na sacola, o frete ilustrativo é fixo (`ILLUSTRATIVE_SHIPPING_CENTS` em `shared/format.ts`) e entra no total quando há itens. No checkout, o resumo guarda linhas, quantidades, subtotal, frete e total. O frete fica em branco até a modalidade. A cotação local devolve uma modalidade, Padrão, a R$ 32,00 em 5 dias, somados aos dias de feitura. Estoque é por variante: `unidade` (número em `stock`) ou `sob_demanda` (`leadDays`, sem baixa de estoque). A vela Vetiver usa encomenda de 5 dias.

O checkout separa comprador, endereço, entrega, pagamento e resumo. As regras ficam em `validate.ts` e `summary.ts`. CEP, frete e pagamento passam por `services.ts`, nas rotas `serviceRoutes`. Com `shipping` vazio, a cotação é local. Com `payment` vazio, `submitPayment` não é chamado. O CEP usa o modelo `serviceRoutes.postalCode`. Ao concluir, a sacola é limpa e a mesma tela mostra o pedido, a entrega e o agradecimento. Se o endpoint de pagamento responde, a confirmação inclui o código Pix ou o boleto devolvido.

`id` e `slug` são campos distintos. A URL pública usa o slug. A sacola e os favoritos usam o id. Hoje os dois valores coincidem no catálogo local.

## Catálogo

Quatro categorias em `features/catalog/data.ts`, nesta ordem:

- `casa-velas` — velas em vidro e em cerâmica
- `casa-fragrancias` — difusor e aromatizante
- `casa-decoracao` — peças de madeira, pedra, cerâmica e papel
- `vestuario` — peças e acessórios masculinos

A ordem do array `categories` é a ordem no submenu Casa, no rodapé e na home. O menu é um painel à esquerda. O botão, a busca e a sacola ficam na barra em qualquer largura. Na tela de login e de criar conta, os três saem da barra. Os títulos são Menu, Minha conta e Sobre. Menu lista Início, Novidades, Vestir, Casa, Velas, Fragrâncias e Decoração. Minha conta lista Preferências, Favoritos e Sacola. A tela Preferências reúne Informações da conta, Aparência e Idioma. Sobre lista Contato e Informações. Com papel `admin` ou `superadmin`, Administração aparece no fim do menu e abre `/admin`. Abaixo de 900 px a barra não mostra o ícone de conta nem o de favoritos. Numa integração futura a ordem das categorias vem da API, no campo `position` de `categories`, e nenhuma tela mantém lista fixa de categorias. "Objeto" não é rótulo da marca: a categoria chama-se decoração e cada peça usa a matéria como descritor.

Casa e vestuário são linhas (`line`), não submarcas. Para incluir uma peça, acrescente um objeto ao array `products` com `id`, `slug`, `name`, `descriptor`, `category`, `line`, textos, `images`, `facets`, `specs`, `variants` e `related`. `badge` e `featuredRank` controlam novidade, destaque e a ordenação padrão. Variações de roupa podem usar `apparel()` (cor × tamanho) ou `matrix()`.

Texto de apoio é curto: `description` de categoria tem no máximo duas frases; `short` de peça, uma. Quando falta espaço para um detalhe, ele vai para `specs` ou para a descrição da peça, não para a linha de apoio.

Cada categoria tem quatro rótulos, com funções distintas: `nav` no submenu Casa e no rodapé, `eyebrow` acima do título, `name` no título da listagem e nos metadados, e `description` na linha de apoio. Vestuário usa `Guarda-roupa` e `Seleção para homens`, para o nome da linha não voltar três vezes na mesma tela.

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

Em Aparência, sol e lua gravam `dl-theme` com `light` ou `dark`. Em Idioma, a escolha grava `dl-language` com `pt` ou `en` e troca o texto da interface. A tabela acima é o modo claro. No escuro os tokens trocam de valor entre essas cores: fundo espresso, texto marfim, texto secundário areia, faixa nogueira. Camel permanece ponto, filete e foco.

A tipografia de tela é Jost (Google Fonts), alternativa prevista no manual enquanto a Futura PT não tem licença web. Jost não entra no desenho do monograma.

O logotipo em `features/shell/components/Logo.tsx` tem três variantes: `principal`, `horizontal` (cabeçalho) e `monogram` (rodapé). O desenho é o contorno do manual: Futura Medium redesenhada, letras espresso e ponto camel.

Ícones de busca, conta, favoritos e sacola são função da loja, não elementos da marca. Cores de roupa (marinho, oliva, cinza e outras em `colorSwatches`) ficam fora da paleta institucional.

Layout mobile first. A navegação de desktop entra a partir de 900 px. O botão do menu, a busca e a sacola permanecem na barra, fora da tela de login e de criar conta. Largura máxima do conteúdo: 1120 px.

A tela mostra só o que está em uso. Ordenação e filtros moram juntos num modal, aberto pelo botão `Filtros`, que leva o ícone de ordenação e soma quantos critérios estão ativos. O modal é `features/catalog/components/FilterSheet.tsx`, entra pela direita, traz `Ordenar`, `Preço` e os grupos da categoria, e fecha por Esc, pelo X, pelo fundo ou pelo botão que diz quantas peças restam. Ao fechar, o foco volta ao botão `Filtros`. Grade e lista são dois ícones. Cor, tamanho e volume vivem dentro da peça: cada opção é uma linha com o valor atual, e as alternativas aparecem ao clicar. Variação com um único valor não vira controle. A listagem não conta peças na barra: a quantidade aparece dentro da peça, no seletor que acompanha o botão da sacola.

Sem seções publicadas, a home abre com um carrossel de quatro imagens que alterna casa e vestuário, definido em `features/home/slides.ts`. Cada imagem leva à categoria correspondente, a linha aparece num rótulo abaixo da foto, e os controles são dois pontos de filete e duas setas que surgem no ponteiro ou no foco. A troca automática acontece a cada 6 s, para quando o ponteiro ou o foco entra no carrossel e não roda com `prefers-reduced-motion: reduce`. No celular, arrastar troca a imagem. Abaixo do carrossel ficam os acessos Casa e Vestir, a grade de categorias, o texto institucional, a seleção e uma faixa com três fotografias do cotidiano. Com seções em `GET /home`, `features/home/components/HomeBlocks.tsx` desenha cada bloco pelo `component_type`. O texto vem de campos estruturados. HTML vindo da resposta não é gravado nem renderizado.

A busca é uma só, a do cabeçalho, em `features/search/components/SearchPanel.tsx`. Abre com a loja inteira à vista e vai estreitando a lista conforme a pessoa digita. O botão `Filtros` dela abre o mesmo modal da listagem, com ordenação, faixa de preço e categoria. `Ver em página` aparece quando há texto e leva a `/search`, que continua servindo para link e para ver em grade.

O rodapé tem quatro grupos: Explorar, Minha conta, A marca e Atendimento. No celular ficam em duas colunas; a partir de 900 px, em quatro. Um filete separa a base. Nela, o ícone do Instagram fica à esquerda, seguido do monograma e do ano, em tipo menor. O endereço fica em `features/shell/social.ts`. À direita ficam Privacidade, Termos e Cookies. Cookies reabre o aviso.

As cartas ficam em `features/content/letters.ts`. O primeiro cadastro abre a confirmação na home. A recuperação de senha chama `POST /auth/forgot-password` e confirma por diálogo; o link do e-mail abre `/account?token=` para `POST /auth/reset-password`. Ao concluir o checkout, a tela mostra o pedido, a entrega e o agradecimento. Nenhuma carta é enviada.

O aviso de cookies abre no primeiro login, quando ainda não há escolha em `dl-cookies`, e pelo link Cookies do rodapé. É uma faixa fixa no pé da tela, inversa à página: espresso sobre marfim no claro e marfim sobre espresso no escuro, com `Continuar sem aceitar`, `Preferências` e `Aceitar`. Em preferências, os necessários ficam marcados e travados; a medição de uso é opcional. A escolha vai para `dl-cookies` e o aviso não volta sozinho.

## Escopo desta etapa

O código atual é só o frontend. Banco, pagamento, frete real, painel e processamento de pedido ainda não existem. `features/catalog/queries.ts` e `useStore()` são a costura prevista para essa evolução.

A camada seguinte está especificada em `docs/`: arquitetura alvo, esquema do banco, contratos de API e etapas de implantação. As edições em PDF e DOCX ficam em `~/Downloads/dl`: os quatro documentos na raiz dessa pasta, e a separação por camada em `api-backend`, `bd`, `frontend` e `app-mobile-android`. Não há Markdown nessa pasta.

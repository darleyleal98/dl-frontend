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
features/home/             carrossel de abertura, blocos publicados e carta
features/catalog/          remote.ts (catálogo da API), queries.ts, useCatalog, CatalogGate, data.ts (categorias da marca), grade e card
features/product/          página da peça
features/cart/             sacola
features/checkout/         etapas, modelos, serviços, resumo e ação que recalcula o preço
features/search/           painel de busca do cabeçalho e ação que abre /search
features/account/          entrada e conta neste navegador
features/admin/            blocos da home para papel admin ou superadmin: lista, ordem, publicação e imagem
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
| Server Component | páginas em `app/` | metadados, parâmetros da rota e composição de tela |
| Client Component de catálogo | `features/catalog/components/CatalogPages.tsx` | seleção da home, `/house`, categoria e peça, lidas do catálogo da API |
| Client Component | `features/*/components` com `"use client"` | interação, estado de sessão, `localStorage` |
| Validação | `features/*/actions.ts` | busca, contato, conta e checkout, executados no navegador |

Funções existentes: `searchPath` (abre `/search?q=`), `registerMessage`, `saveAccount` e `registerOrder`. `saveAccount` valida e-mail e senha, aceita `provider` opcional em `google`, `outlook` ou `apple` e devolve papel `cliente`. A tela grava `dl-conta` e abre `/`. A senha não entra na resposta nem em `dl-conta`. Não abre sessão no provedor. `registerOrder` valida comprador, endereço, entrega e a forma de pagamento, relê cada variante por `id`, recota o frete, ignora preço vindo do cliente, limita quantidade ao saldo no modo unidade e não recebe nem devolve dado de cartão.

O estado do checkout fica num objeto com `buyer`, `address`, `delivery` e `payment`. O resumo é derivado em `summary.ts`. Máscaras ficam em `masks.ts`. Regras ficam em `validate.ts`. `services.ts` concentra CEP, cotação e pagamento em `serviceRoutes`. `postalCode` é um modelo de URL. `shipping` vazio usa a cotação local: modalidade Padrão, R$ 32,00, 5 dias, somados a `leadDays`. `payment` vazio, ou sem URL `https`, faz `submitPayment` retornar `null`. Com a rota `https` preenchida, o corpo enviado traz só `method`. Número, validade e código do cartão ficam no estado da etapa e não saem do navegador. A resposta usada na tela é `{ method, code, line, url }`, e `url` só permanece se for `https`. A tela percorre comprador, endereço, entrega e pagamento e conserva os campos ao voltar.

Com `NEXT_PUBLIC_PAYMENT_METHODS` contendo `pix` ou `credit_card`, `features/payments/` substitui `registerOrder` e `submitPayment` na conclusão. `config.ts` lista as formas que a API conclui: `pix` e `credit_card`. A etapa do comprador pede CPF, validado por `isValidCpf` em `validate.ts`. `api.ts` confere a sacola nas variantes da API (`GET /products/{slug}`) ao abrir o checkout, pelo UUID da variante e, na falta dele, pelas `options`. `checkServerItems` devolve as peças sem variante comprável, e a primeira etapa as lista e bloqueia o avanço. O painel envia as categorias e peças de `data.ts` para a API: `features/admin/catalogSync.ts` cria categorias, peças publicadas e variantes com as mesmas `options`, preço e estoque. Depois, `api.ts` cota em `POST /shipping/quote`, envia a sacola (`DELETE /cart`, `POST /cart/items`) e cria o pedido em `POST /orders` com `Idempotency-Key` e `buyer.cpf`. `toFlowError` traduz `error.code` em mensagem e no campo a corrigir. `models.ts` valida cada resposta antes do uso. `storage.ts` grava em `dl-payment` só `order_id` e `transaction_id`. `features/checkout/draft.ts` guarda o formulário em `sessionStorage` (`dl-checkout-draft`), cifrado com AES-GCM 256. A chave é gerada no navegador, não exportável, e fica no IndexedDB `dl-vault`. O id da conta entra como dado autenticado, e o rascunho vence em 24 h. Campos de cartão não entram. Sem IndexedDB ou Web Crypto, nada é gravado. `CheckoutView` restaura o rascunho ao abrir e o apaga ao concluir o pedido, e `AuthGate` o apaga quando a sessão termina. `/checkout/payment` (`PaymentStatusView`) relê pedido e cobrança na API. No Pix, busca `GET /payments/{id}/pix` e mostra QR Code, copia e cola e validade (`PixPanel`). No cartão, mostra o link para `checkout_url`. A tela consulta o status com o intervalo de `polling.ts` até `paid`, `refused`, `cancelled` ou `refunded`. `/admin` inclui `PaymentsBoard` (`features/admin/payments.ts`): pedidos, cancelamento, sincronização, estorno e eventos do webhook. O contrato está em `docs/api.md`, seção 7.1.

Rotas: `/`, `/house`, `/category/[slug]`, `/product/[slug]`, `/search`, `/favorites`, `/cart`, `/checkout`, `/account`, `/preferences`, `/preferences/appearance`, `/preferences/language`, `/about`, `/curation`, `/contact`, `/policies`, `/admin`. Os segmentos ficam em inglês. O texto renderizado fica em português.

A home e as páginas da vitrine abrem sem sessão; as peças só aparecem com login. `AuthGate` exige sessão (`dl-tokens` + `dl-conta`) em `/favorites`, `/checkout` e `/admin`. Sem sessão, o coração, o Adicionar à sacola e o Continuar da sacola abrem `/account?next=` com a rota pedida. Com sessão, o ícone de conta do cabeçalho abre a conta. Sem sessão, abre o modal `DlDialog` que orienta a entrar; Entrar abre `/account?next=` com a rota atual. A entrada válida segue `next` ou abre a home. `dl-tokens` guarda `refresh_token` e `started_at`, a hora do login. O access token fica em memória. A sessão vale 24 h a partir do login: o refresh mantém `started_at`, e depois do prazo `readRefreshToken` e `readAccessToken` chamam `clearSession`. Registro sem `started_at` recebe a hora da leitura. Ao abrir o site com refresh token, `restoreSession` chama `POST /auth/refresh`, grava os dois tokens novos e atualiza `dl-conta` com o `user` da resposta. Se a API recusar o refresh (400, 401, 403, 404 ou 422), `clearSession` apaga os tokens e a rota fechada abre o login. Falha de rede, 429 e 5xx mantêm a sessão. Sair do site chama `POST /auth/logout` com Bearer e `{ refresh_token }`, apaga os tokens e encerra o Firebase Auth. Sem essa sessão, `/favorites`, `/checkout` e `/admin` abrem o login. Com ela, Favoritos e Sacola abrem as próprias telas. Depois de `GET /me`, o papel gravado em `dl-conta` é o da API (`customer` vira `cliente`). `/admin` permanece na tela quando esse papel é `admin` ou `superadmin`. Sem sessão, com 401 ou 403, ou com outro papel, a rota abre `/account`. A tela lê `GET /admin/home/sections`, grava cada bloco em `PATCH /admin/home/sections/{id}` e a ordem completa em `PATCH /admin/home/reorder` com `ordered_ids`. O bloco guarda `component_type`, textos `{pt, en}` e `payload` estruturado. A tela não grava nem desenha HTML. A imagem segue em `POST /admin/media/upload?folder=home`, campo `file`, e a resposta usada é `public_url`. JPEG, PNG ou WebP, até 5 MB. A home pública lê `GET /home`. Com seções publicadas, `features/home/components/HomeBlocks.tsx` desenha cada bloco pelo `component_type`. Sem seções, ou se a leitura falha, a composição estática permanece.

Catálogo: as peças vêm da API e exigem login. `features/catalog/remote.ts` lê `GET /categories`, todas as páginas de `GET /products` (`page_size=50`) e `GET /products/{slug}` de cada peça, quatro por vez, e converte para `Category` e `Product`. O `id` da peça é o slug, e o `id` da variante é o UUID da API. Variante inativa e peça sem variante ativa não entram. O estoque é `qty_available - qty_reserved`; `on_demand` vira `sob_demanda` com `leadDays`. Imagem só entra por `https` ou caminho do site. `features/shell/providers.tsx` carrega o catálogo com a sessão aberta e a cada `dl-account-updated`, e o esvazia em `dl-session-cleared`. O estado fica em `queries.ts` (`idle`, `guest`, `loading`, `ready`, `error`) e chega aos componentes por `useCatalog()`, com o estado inicial na hidratação. `useStore().ready` espera o catálogo parar. Com o catálogo pronto, linhas da sacola e favoritos ausentes da API saem do navegador. `features/catalog/data.ts` guarda as quatro categorias da marca, usadas no menu, no rodapé e nas linhas da home; as 14 peças dele servem aos testes e ao envio pelo painel. Slug da marca sem categoria igual na API mostra as peças da mesma linha. A exportação estática gera só os slugs da marca em `/category/[slug]` e `/product/[slug]`. Preços em centavos, frete ilustrativo fixo de R$ 32,00 (`ILLUSTRATIVE_SHIPPING_CENTS`) fora do checkout pela API.

Estado no navegador:

| Chave | Conteúdo |
|---|---|
| `dl-cart` | `{ productId, variantId, qty }` |
| `dl-favorites` | ids de produto |
| `dl-conta` | e-mail e papel `cliente`; `provider` e nome quando existirem. Sem senha |
| `dl-mensagens` | até 20 mensagens de contato |
| `dl-cookies` | `{ medicao, em }` |
| `dl-catalog` (`sessionStorage`) | cópia do catálogo da API com o id da conta e a hora; vale 10 min, atualizada pela API em segundo plano; apagada ao sair |
| `dl-theme` | `light` ou `dark`. No escuro, fundo espresso, texto marfim, secundário areia, faixa nogueira. Camel não vira texto |

Não há cookie de terceiro, rastreador de publicidade nem ferramenta de medição ligada. O aviso abre no primeiro login, quando `dl-cookies` ainda não existe, e pelo link Cookies do rodapé. O primeiro cadastro mostra na home a carta de confirmação. Pedido, entrega e agradecimento aparecem na própria tela. Nenhuma carta é enviada. A conta autentica via API (`/auth/login`, `/auth/register`, `/auth/firebase`, `/auth/forgot-password`, `/auth/reset-password`) e grava o refresh token em `dl-tokens`. O access token não sai da memória. O contato ainda não envia. O pagamento só parte quando `serviceRoutes.payment` está preenchido ou quando `NEXT_PUBLIC_PAYMENT_METHODS` liga a cobrança pela API.

### Painel de administração

Rota `/admin` (`app/admin/page.tsx`, fora da indexação). A tela é `features/admin/components/AdminView.tsx` e tem três blocos, nesta ordem: Home (`LayoutBoard`), Catálogo na API (`CatalogSyncBoard`) e Pagamentos (`PaymentsBoard`). Toda chamada passa por `apiFetch` ou `apiUpload` com Bearer. A API confere o papel de novo em cada rota.

Acesso:

1. Sem sessão (`hasSession()` falso), a rota abre `/account`.
2. Com sessão, `GET /me` lê o papel. `admin` e `superadmin` abrem o painel; outro papel abre `/account`.
3. 401 ou 403 em `GET /me` abrem `/account`. Outra falha usa o papel gravado em `dl-conta`.
4. `superadmin` libera o estorno. `admin` vê o resto do painel.
5. Com papel `admin` ou `superadmin` em `dl-conta`, o menu mostra Administração no fim.

Home (`LayoutBoard`, `SectionEditor`, `HomePreview`, regras em `features/admin/home.ts`):

| Ação | Comportamento | Rota |
|---|---|---|
| Abrir | Lista os blocos por `position` | `GET /admin/home/sections` |
| Status | Filtra a lista por Todos, Rascunho, Publicado ou Arquivado | — |
| Adicionar bloco | Escolhe o tipo, cria em rascunho no fim da lista e abre o editor | `POST /admin/home/sections` |
| Arrastar | Reordena por mouse, toque (150 ms) ou teclado; envia a ordem completa. Falha devolve a ordem anterior | `PATCH /admin/home/reorder` com `ordered_ids` |
| Editar | Abre o editor do bloco; salva só os campos alterados (`sectionPatch`) | `PATCH /admin/home/sections/{id}` |
| Publicar, Despublicar | Alterna `published` e `draft` | `PATCH /admin/home/sections/{id}` com `status` |
| Duplicar | Cria cópia em rascunho no fim e abre o editor | `POST /admin/home/sections` |
| Arquivar | Grava `archived` | `PATCH /admin/home/sections/{id}` com `status` |
| Ver como fica | Desenha os blocos não arquivados com `HomeBlocks` em modo de pré-visualização, em PT ou EN, desktop ou celular. Com o editor aberto, o bloco em edição aparece com as alterações ainda não salvas. Peça fora do catálogo público e bloco de produtos sem peça aparecem como aviso | — |

Tipos de bloco (`component_type`) e conteúdo do `payload`:

| Tipo | Rótulo | `payload` |
|---|---|---|
| `hero_banner` | Banner | `banner_slug`, ou imagem com `alt_i18n`, `link_url` e `cta_i18n` |
| `editorial_text` | Texto | `body_i18n` |
| `image_section` | Imagem | imagem, `alt_i18n`, `link_url`, `align` (`left`, `center`, `right`) |
| `product_carousel` | Produtos | `product_slugs`, escolhidos de `GET /admin/products` |
| `collection_grid` | Coleções | `collection_slugs`, de `GET /admin/collections` |
| `category_section` | Categorias | `category_slugs`, de `GET /admin/categories` |
| `promotional_banner` | Promoção | imagem, `alt_i18n`, `link_url` obrigatório, `cta_i18n` |
| `line_cards` | Linhas | `lines` com `casa` e `vestuario` |

O editor tem abas PT e EN para título, subtítulo, descrição e textos do `payload`. Status, Publicar em e Encerrar em ficam no fim; as datas são gravadas em UTC. Na escolha de produtos, categorias e coleções, a busca filtra a lista e a seleção tem Subir, Descer e Remover. A imagem segue em `POST /admin/media/upload?folder=home`, JPEG, PNG ou WebP até 5 MB, e o bloco guarda `image_asset_id` e `public_url`. Todo texto passa por `plainText`, que remove marcação HTML.

Validação antes de salvar:

- título em português obrigatório;
- Encerrar em depois de Publicar em;
- texto alternativo em PT e EN quando há imagem;
- texto em PT no bloco Texto;
- identificador no Banner por identificador;
- imagem enviada nos blocos com imagem;
- link no bloco Promoção.

Abrir o editor e abrir Ver como fica gravam, cada um, uma entrada no histórico com a mesma URL. Voltar com a pré-visualização aberta fecha só a pré-visualização; Fechar retira a entrada dela. Voltar, no navegador ou no celular, fecha o editor e mantém `/admin`; com alteração pendente, pede confirmação antes. Salvar e Cancelar retiram essa entrada. Cancelar com alteração pendente pede confirmação. Erros da API viram mensagem em `features/admin/errors.ts`: 403 sem permissão, 422 com o nome do campo, 401 pede entrada, rede usa a mensagem de conexão.

Na home pública, `GET /home` devolve os blocos vivos. Bloco vivo é `published`, com Publicar em vazio ou no passado e Encerrar em vazio ou no futuro (`isLive`). Sem bloco vivo, a home estática permanece. O bloco Produtos mostra só peças presentes no catálogo da API carregado; sem login, mostra o convite para entrar.

Catálogo na API (`CatalogSyncBoard`, `features/admin/catalogSync.ts`): Enviar catálogo pede confirmação e cria na API as categorias e as 14 peças de `features/catalog/data.ts` que ainda não existem, publicadas, com preço e estoque do arquivo. O botão mostra Enviando N de 14. Peça ou variante existente não muda. O resumo lista peças criadas, existentes, variantes e categorias novas, e as que falharam. O contrato está em `docs/api.md`, seção Catálogo na API.

Pagamentos (`PaymentsBoard`, `features/admin/payments.ts`):

| Bloco | Comportamento | Rota |
|---|---|---|
| Pedidos | Número, data, total e situação do pagamento, 20 por página com Mais pedidos. Cancelar pede confirmação | `GET /admin/orders`, `PATCH /admin/orders/{id}/status` com `cancelled` |
| Transação | Id (UUID) e Atualizar pagamento mostram situação, forma, valor, tarifa, valor líquido, estornado e hora da consulta | `POST /admin/payments/transactions/{id}/sync` |
| Estorno | Só `superadmin` e transação `paid`. Valor em reais (vazio estorna o restante) e motivo de 3 a 500 caracteres, com confirmação | `POST /admin/payments/transactions/{id}/refund` |
| Eventos do webhook | Filtro por Falha do provedor, Pago depois do cancelamento ou Cobrança sem pedido; Reprocessar nos tipos aceitos | `GET /admin/payments/webhook-events`, `POST .../{id}/reprocess` |

Os códigos de erro e as mensagens do bloco Pagamentos estão em `docs/api.md`, seção 7.1.

## 3. Invariantes

1. `features/catalog/queries.ts` é a única leitura de catálogo usada pelas páginas. A API alimenta o estado dessas funções por `features/catalog/remote.ts`.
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
features/catalog/remote.ts     consome a API de catálogo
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

## 5. Segurança do site

A API emite `access_token` e `refresh_token` no corpo de `POST /auth/login` e `POST /auth/firebase`. O site guarda o access token só em memória e o envia em `Authorization: Bearer`. O refresh token fica em `dl-tokens` para manter o login entre visitas, o que só é seguro sem XSS na origem. `POST /auth/firebase` recebe só `{ id_token }`. Em 401, `refreshAccessToken` faz uma renovação por vez, compartilhada entre chamadas e, com `navigator.locks`, entre abas, grava o par novo e repete a chamada uma vez. Cada chamada, incluída a leitura do corpo, tem prazo de 30 s (`REQUEST_TIMEOUT_MS`); depois dele, `RequestTimeoutError` (um `TypeError`) segue o tratamento de falha de rede. A espera pelo lock tem prazo de 35 s; esgotado, a renovação devolve `null` e a sessão fica gravada. Não há cookie de sessão nem Route Handler intermediário: a API não emite cookie `HttpOnly`, e um proxy no Next.js passaria a ser outra autoridade de sessão. `apiFetch` aceita só caminho relativo e, em produção, só base `https`. O retorno depois do login passa por `readReturnPath` e só aceita caminho interno. A home pública desenha texto sem HTML e link só relativo ou `https`.

No servidor da Vercel, sem `NEXT_PUBLIC_BASE_PATH`, `next.config.ts` envia `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`. A política de script inclui `'unsafe-inline'` porque o Next.js e o script de tema injetam script na página. Em produção, `script-src` não inclui `'unsafe-eval'`. No `next dev`, a política inclui `'unsafe-eval'` e a conexão local, para o Next.js hidratar a página. A exportação estática, quando `NEXT_PUBLIC_BASE_PATH` está definido, não envia esses cabeçalhos. A chave do Firebase Web é configuração pública do SDK, lida de `NEXT_PUBLIC_FIREBASE_*` quando existir, com o app `darleyleal` como reserva. Não há credencial administrativa no repositório.

O painel `/admin` abre para `admin` e `superadmin`. Não há tela exclusiva de `superadmin`. A visibilidade no site não substitui a autorização da API.

## 6. Convenções de interface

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

Layout mobile first. Navegação de desktop a partir de 900 px. O botão do menu, a busca e a sacola permanecem na barra, fora da tela de login e de criar conta. Largura máxima de conteúdo de 1120 px.

## 7. Acessibilidade

Controles com rótulo textual ou `aria-label`, estado em `aria-expanded`, `aria-pressed` e `aria-current`, erro associado ao campo, foco visível em Camel, link de salto para o conteúdo e fechamento por Escape nas camadas sobrepostas. Contraste de texto em Espresso ou Walnut sobre Ivory.

O diálogo de filtros usa `role="dialog"`, `aria-modal="true"`, foco inicial no botão de fechar, ciclo de Tab contido no painel, Escape tratado no próprio painel e devolução do foco ao botão de origem. Camadas sobrepostas fecham uma por vez.

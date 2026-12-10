# Contratos de API

Interface HTTP da loja Darley Leal, servida por FastAPI. Acompanha `arquitetura.md` e `modelo-de-dados.md`. Os caminhos podem ser ajustados na implementação, desde que o frontend consuma a API por um único cliente, dentro de `features/catalog/queries.ts`.

## 1. Convenções

- JSON em requisição e resposta, UTF-8, `Content-Type: application/json`.
- Valores monetários em centavos, inteiros, com sufixo `_cents`.
- Datas em ISO 8601, UTC.
- Rotas de leitura pública não exigem credencial. Rotas de pedido exigem sessão de cliente. Rotas `/admin` exigem papel interno.
- Erro responde com `status`, `code` e `message`; `message` é texto curto, exibível na interface.

| Situação | HTTP | `code` |
|---|---|---|
| Corpo inválido | 422 | `validacao` |
| Recurso ausente ou não publicado | 404 | `nao_encontrado` |
| Sem sessão | 401 | `sem_sessao` |
| Papel insuficiente | 403 | `sem_permissao` |
| Saldo insuficiente | 409 | `estoque_insuficiente` |
| UF sem faixa de frete | 409 | `entrega_indisponivel` |

## 2. Catálogo público

| Método | Caminho | Resposta |
|---|---|---|
| GET | `/health` | Estado do processo e conexão com o banco |
| GET | `/categories` | Lista de categorias com `slug`, `line`, `nav`, `eyebrow`, `name`, `description` e imagem, ordenada por `position` |
| GET | `/categories/{slug}` | Categoria e definição de filtros |
| GET | `/products?category=&sort=&q=` | Lista publicada, com preço de vitrine e primeira imagem |
| GET | `/products/{slug}` | Peça com variantes, ficha, facetas, imagens e disponibilidade |
| GET | `/products/{slug}/related` | Peças próximas, na ordem gravada |
| GET | `/search?q=` | Busca por nome, descritor, textos, categoria e facetas |
| GET | `/shipping/quote?uf=` | Valor e prazo da faixa cadastrada |

Produto não publicado responde 404 em qualquer rota pública.

`sort` aceita `destaque`, `mais-vendidos`, `menor-preco`, `maior-preco` e `nome`. `mais-vendidos` ordena por unidades pagas e, na ausência de pedidos, por `featured_rank`.

Filtro e ordenação passam a ser resolvidos no servidor quando a query vier preenchida. Enquanto o payload for o catálogo publicado inteiro, filtrar no cliente permanece válido.

## 3. Pedido

| Método | Caminho | Comportamento |
|---|---|---|
| POST | `/orders` | Recebe itens (`variant_id`, `qty`), comprador, endereço e UF. Recalcula valores e grava o pedido |
| GET | `/orders/{code}` | Resumo do pedido da própria conta |
| GET | `/orders` | Pedidos da conta autenticada |

`POST /orders` valida nesta ordem:

1. a sessão pertence a uma conta com papel `cliente`;
2. cada variante existe e o produto está publicado;
3. no modo unidade, `qty` não passa de `stock`;
4. no modo sob demanda, não há saldo a verificar e `lead_days` é copiado para a linha;
5. o preço unitário é o `price_cents` do banco;
6. o frete vem de `shipping_rates` pela UF informada;
7. o pedido grava a cópia dos textos e dos valores;
8. no modo unidade, o saldo é reservado e o movimento de estoque é gravado na mesma transação.

Preço enviado no corpo é ignorado. A resposta traz `code`, status, itens copiados, totais e, quando houver peça sob demanda, o prazo de feitura.

## 4. Pagamento

| Método | Caminho | Comportamento |
|---|---|---|
| POST | `/orders/{code}/payments` | Cria a cobrança no provedor a partir do pedido já gravado |
| GET | `/orders/{code}/payments` | Estado da cobrança |
| POST | `/webhooks/payments` | Confirmação do provedor |

Requisitos do provedor: Pix, boleto e cartão com campos seguros no cliente, e webhook assinado. O provedor e suas credenciais são configurados por variável de ambiente; trocá-lo altera adaptador e webhook, não o modelo de pedido.

Número, validade e código de cartão não são aceitos por nenhuma rota da loja.

O webhook valida a assinatura, é idempotente por `provider_payment_id` e só então muda o pedido para `pago` e consolida a baixa de estoque. Repetição da mesma notificação não duplica pedido, pagamento ou movimento de estoque. Pagamento recusado mantém o saldo reservado até a expiração de 48 horas.

## 5. Administração

Sessão própria, exigida em todas as rotas `/admin`. Papel `admin` para catálogo, preço, publicação, frete e contas; papel `user` para leitura de pedido e ajuste de estoque.

| Método | Caminho | Uso |
|---|---|---|
| POST | `/admin/session` | Entrada pelo mesmo provedor de identidade, restrita a papel interno |
| GET, POST | `/admin/products` | Listar e criar |
| GET, PATCH | `/admin/products/{id}` | Editar, publicar, despublicar |
| POST, DELETE | `/admin/products/{id}/images` | Enviar, ordenar e remover foto |
| PATCH | `/admin/variants/{id}` | Preço e estoque |
| GET | `/admin/orders` | Lista com filtro por status |
| PATCH | `/admin/orders/{code}` | Status e código de rastreio |
| GET, PUT | `/admin/shipping-rates` | Faixas de frete |

Ajuste de estoque pelo painel grava `stock_movements` com motivo `ajuste`. Publicar ou despublicar reflete na vitrine sem novo deploy.

## 6. Cobertura de teste exigida

- Preço enviado no corpo do pedido é ignorado.
- Pedido com quantidade acima do saldo responde 409.
- Reserva expirada devolve saldo e muda o status para `expirado`.
- Webhook repetido não duplica efeito.
- Rota `/admin` sem sessão responde 401 e com papel insuficiente responde 403.
- UF sem faixa de frete responde 409.

## 7. Endpoints consumidos pelos clientes

Base: `https://dl-backend-je3n.onrender.com/api/v1`. Os caminhos abaixo são relativos a essa base.

| Cliente | Ponto de configuração |
|---|---|
| Site | `NEXT_PUBLIC_API_BASE_URL`, com padrão em `shared/api/client.ts`; inclui `/api/v1` |
| App | `ApiConfig.baseUrl` e `ApiConfig.API_PREFIX` em `data/remote/ApiConfig.kt` |

As chamadas JSON do site passam por `apiFetch` e o envio de arquivo por `apiUpload` (`shared/api/client.ts`). Todas as do app passam por `DlApiClient` (`data/remote/DlApiClient.kt`). Os dois renovam a sessão em `POST /auth/refresh` ao receber 401 e repetem a requisição uma vez.

### 7.1 Site

| Método | Endpoint | Função | Chamada em |
|---|---|---|---|
| POST | `/auth/login` | `login` (`features/account/api.ts`) | `features/account/actions.ts` |
| POST | `/auth/register` | `register` | `features/account/actions.ts` |
| POST | `/auth/firebase` | `sessionFromFirebase` | `features/account/google.ts` |
| POST | `/auth/refresh` | `refreshAccessToken` | `shared/api/client.ts` |
| POST | `/auth/logout` | `logoutRemote` | `features/account/components/AccountView.tsx` |
| POST | `/auth/forgot-password` | `forgotPassword` | `features/account/actions.ts` |
| POST | `/auth/reset-password` | `resetPassword` | `features/account/actions.ts` |
| GET | `/me` | `fetchMe` | `features/account/components/AuthGate.tsx`, `features/admin/components/AdminView.tsx` |
| GET | `/home` | `fetchPublicHome` | `features/home/components/PublicHome.tsx` |
| GET | `/admin/home/sections` | `fetchHomeSections` | `features/admin/components/LayoutBoard.tsx` |
| POST | `/admin/home/sections` | `createHomeSection`, `duplicateHomeSection` | `features/admin/components/LayoutBoard.tsx` |
| PATCH | `/admin/home/sections/{id}` | `patchHomeSection` | `features/admin/components/LayoutBoard.tsx` |
| PATCH | `/admin/home/reorder` | `reorderHomeSections` | `features/admin/components/LayoutBoard.tsx` |
| GET | `/admin/products` | `fetchAdminOptions` | `features/admin/components/SectionEditor.tsx` |
| GET | `/admin/categories` | `fetchAdminOptions` | `features/admin/components/SectionEditor.tsx` |
| GET | `/admin/collections` | `fetchAdminOptions` | `features/admin/components/SectionEditor.tsx` |
| POST | `/admin/media/upload?folder=home` | `uploadMedia` | `features/admin/components/SectionEditor.tsx` |

`POST /admin/media/upload` usa `multipart/form-data`, campo `file`, com o mesmo bearer de `apiFetch`. A consulta `folder` vale `home`. A tela lê `{ id, public_url, content_type, byte_size, width, height, folder, created_at }` e usa `public_url` como endereço da imagem. Papel `admin` ou `superadmin` em `GET /me` mantém `/admin` aberta. Sem sessão, 401 ou 403, a rota abre `/account`. Arquivo que não seja JPEG, PNG ou WebP, ou que passe de 5 MB, não sai do navegador.

`PATCH /admin/home/reorder` envia `{ ordered_ids }`, a lista completa. `PATCH /admin/home/sections/{id}` envia só os campos alterados. O `payload` é um objeto por `component_type`: `hero_banner`, `editorial_text`, `image_section`, `product_carousel`, `collection_grid`, `category_section`, `promotional_banner` ou `line_cards`. Texto de bloco é `{ pt, en }`. A resposta não é interpretada como HTML.

Fora da API da loja, `lookupPostalCode` em `features/checkout/services.ts` consulta `serviceRoutes.postalCode` (ViaCEP), chamado por `features/checkout/components/CheckoutView.tsx`. `serviceRoutes.shipping` e `serviceRoutes.payment` estão vazios: frete é local e pagamento não é enviado. Catálogo, favoritos, sacola, pedido e contato não chamam a API.

### 7.2 App

Caminhos relativos a `dl_mobile/shared/src/commonMain/kotlin/com/darleyleal/dl/`.

| Método | Endpoint | Função em `DlApiClient` | Chamada em |
|---|---|---|---|
| POST | `/auth/register` | `register` | `data/repository/ApiAuthRepository.kt` |
| POST | `/auth/login` | `login` | `data/repository/ApiAuthRepository.kt` |
| POST | `/auth/firebase` | `firebaseSession` | `data/repository/ApiAuthRepository.kt` |
| POST | `/auth/refresh` | `refresh` | `data/remote/DlApiClient.kt` |
| POST | `/auth/logout` | `logout` | `data/repository/ApiAuthRepository.kt` |
| POST | `/auth/forgot-password` | `forgotPassword` | `data/repository/ApiAuthRepository.kt` |
| GET | `/auth/me` | `me` | `data/repository/ApiAuthRepository.kt` |
| GET | `/categories` | `listCategories` | `data/repository/RemoteCatalogRepository.kt` |
| GET | `/products` | `listProducts` | `data/repository/RemoteCatalogRepository.kt` |
| GET | `/products/{slug}` | `getProduct` | `data/repository/RemoteCatalogRepository.kt` |
| GET | `/products/{slug}/related` | `relatedProducts` | `data/repository/RemoteCatalogRepository.kt` |
| GET | `/home` | `getHome` | `data/repository/RemoteCatalogRepository.kt` |
| GET | `/cart` | `getCart` | `presentation/store/StoreViewModel.kt` |
| POST | `/cart/items` | `addCartItem` | `presentation/store/StoreViewModel.kt` |
| PATCH | `/cart/items/{item_id}` | `patchCartItem` | `presentation/store/StoreViewModel.kt` |
| DELETE | `/cart/items/{item_id}` | `deleteCartItem` | `presentation/store/StoreViewModel.kt` |
| DELETE | `/cart` | `clearCart` | declarada, sem chamada |
| GET | `/me/favorites` | `listFavorites` | `presentation/store/StoreViewModel.kt` |
| POST | `/me/favorites/{product_id}` | `addFavorite` | `presentation/store/StoreViewModel.kt` |
| DELETE | `/me/favorites/{product_id}` | `removeFavorite` | `presentation/store/StoreViewModel.kt` |
| POST | `/shipping/quote` | `quoteShipping` | `presentation/store/StoreViewModel.kt` |
| POST | `/orders` | `createOrder`, com `Idempotency-Key` | `presentation/store/StoreViewModel.kt` |
| GET | `/me/orders` | `listOrders` | `presentation/store/StoreViewModel.kt` |
| GET | `/me/orders/{order_id}` | `getOrder` | `presentation/store/StoreViewModel.kt` |

O app não chama `/auth/reset-password`.

### 7.3 Divergências entre os clientes

- Sessão: o site lê `GET /me`; o app lê `GET /auth/me`.
- Sacola, favoritos, frete e pedido: o app usa a API; o site usa `localStorage` e cotação local.
- O site chama as rotas `/admin/home`, `/admin/products`, `/admin/categories`, `/admin/collections` e `/admin/media/upload`. O app não chama `/admin`.
- Webhooks não são chamados por nenhum dos dois clientes.

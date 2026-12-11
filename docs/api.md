# Contratos de API

Interface HTTP da loja Darley Leal, servida por FastAPI. Acompanha `arquitetura.md` e `modelo-de-dados.md`. Os caminhos podem ser ajustados na implementação, desde que o frontend consuma a API por um único cliente, `shared/api/client.ts`. O catálogo entra por `features/catalog/remote.ts` e chega às páginas por `features/catalog/queries.ts`.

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

Requisitos do provedor: Pix com QR Code e copia e cola, cartão em página de pagamento hospedada (`checkout_url`) e webhook autenticado. O provedor e suas credenciais são configurados por variável de ambiente; trocá-lo altera adaptador e webhook, não o modelo de pedido.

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
| GET | `/categories`, `/products?page=&page_size=50`, `/products/{slug}` | `fetchRemoteCatalog` (`features/catalog/remote.ts`) | `features/shell/providers.tsx`, com sessão |
| GET | `/products/{slug}` | `resolveServerItems` (`features/payments/api.ts`) | `features/checkout/components/CheckoutView.tsx`, com cobrança ligada |
| POST | `/shipping/quote` | `quoteServerShipping` | `features/checkout/components/CheckoutView.tsx`, com cobrança ligada |
| DELETE | `/cart` | `placeOrder` | `features/checkout/components/CheckoutView.tsx`, com cobrança ligada |
| POST | `/cart/items` | `placeOrder` | `features/checkout/components/CheckoutView.tsx`, com cobrança ligada |
| POST | `/orders` | `placeOrder`, com `Idempotency-Key` | `features/checkout/components/CheckoutView.tsx`, com cobrança ligada |
| GET | `/me/orders/{order_id}` | `fetchOrder` | `features/payments/components/PaymentStatusView.tsx` |
| GET | `/payments/{transaction_id}` | `fetchPayment` | `features/payments/components/PaymentStatusView.tsx` |
| GET | `/payments/{transaction_id}/pix` | `fetchPix` | `features/payments/components/PaymentStatusView.tsx`, com Pix pendente |
| GET, POST | `/admin/categories` | `syncCatalog` (`features/admin/catalogSync.ts`) | `features/admin/components/CatalogSyncBoard.tsx` |
| GET | `/admin/products?q=&page_size=100`, `/admin/products/{id}` | `syncCatalog` | `features/admin/components/CatalogSyncBoard.tsx` |
| POST, PATCH | `/admin/products`, `/admin/products/{id}` | `syncCatalog` | `features/admin/components/CatalogSyncBoard.tsx` |
| POST | `/admin/products/{id}/variants` | `syncCatalog` | `features/admin/components/CatalogSyncBoard.tsx` |
| GET | `/admin/orders?page=&page_size=20` | `fetchAdminOrders` (`features/admin/payments.ts`) | `features/admin/components/PaymentsBoard.tsx` |
| PATCH | `/admin/orders/{id}/status` com `{ "status": "cancelled" }` | `cancelAdminOrder` | `features/admin/components/PaymentsBoard.tsx` |
| POST | `/admin/payments/transactions/{id}/sync` | `syncTransaction` | `features/admin/components/PaymentsBoard.tsx` |
| POST | `/admin/payments/transactions/{id}/refund` | `refundTransaction`, só para `superadmin` | `features/admin/components/PaymentsBoard.tsx` |
| GET | `/admin/payments/webhook-events?outcome=` | `fetchWebhookEvents` | `features/admin/components/PaymentsBoard.tsx` |
| POST | `/admin/payments/webhook-events/{id}/reprocess` | `reprocessWebhookEvent` | `features/admin/components/PaymentsBoard.tsx` |

#### Cobrança no site

A cobrança liga quando `NEXT_PUBLIC_PAYMENT_METHODS` contém `pix`, `credit_card` ou os dois, separados por vírgula. Vazio, o checkout segue o fluxo local descrito abaixo e nenhuma rota desta seção é chamada. `boleto` é ignorado.

Sequência ao concluir:

1. Ao abrir o checkout, `checkServerItems` lê `GET /products/{slug}` com Bearer para todas as peças da sacola, em paralelo, e escolhe a variante de mesmo UUID ou, na falta dele, a variante cujas `options` coincidem com as da linha da sacola. A comparação de `options` ignora maiúsculas e espaços. Peça com 404, variante sem par ou `can_buy` falso entram em `missing`. Com `missing` preenchido, a etapa do comprador mostra as peças, cada uma com "Tirar da sacola", e Continuar fica desativado. Erro de sessão, rede ou 5xx mostra "Tentar de novo". `resolveServerItems` usa a mesma verificação no envio e lança "Uma peça não está disponível para pagamento online." com `field: "cart"`. Com a entrega em erro, Continuar repete a cotação.
2. A etapa de entrega cota em `POST /shipping/quote` com `{ postal_code, items: [{ variant_id, quantity }] }`. O `id` escolhido é o `shipping_method_id` do pedido.
3. `placeOrder` esvazia a sacola do servidor (`DELETE /cart`), grava cada linha em `POST /cart/items` e chama `POST /orders` com `{ buyer: { full_name, email, phone, cpf }, address, shipping_method_id, payment_method }`. `cpf` vai só com números e é validado na etapa do comprador (11 dígitos e dígitos verificadores). O corpo não leva preço, frete, total, status nem `installments`; a API usa 1 parcela.
4. `Idempotency-Key` é um UUID por conteúdo do pedido. Repetir o envio com o mesmo conteúdo reaproveita a chave, e a API devolve o mesmo pedido.
5. A resposta passa por `parseCreatedOrder`: `order.id` e `payment.transaction_id` precisam ser UUID, os centavos inteiros não negativos, e `status` e `method` valores do enum. `dl-payment` guarda `{ order_id, transaction_id }`, a sacola local é limpa e a tela abre `/checkout/payment?order=&txn=`.

`/checkout/payment` lê `GET /me/orders/{order_id}` e `GET /payments/{transaction_id}` e exige `payment.order_id` igual a `order.id`. O total exibido é `total_cents` do pedido. O status vem só de `GET /payments/{transaction_id}`; a URL de retorno e a volta da página de pagamento não aprovam nada.

Pix pendente: a tela chama `GET /payments/{transaction_id}/pix` uma vez e lê `{ payload, encoded_image, expires_at }`. `encoded_image` e `pix_qr_code_base64` viram `data:image/png;base64,…` só se forem base64 puro com até 700 000 caracteres. A tela mostra a imagem, o copia e cola com botão Copiar código e "Válido até" com `expires_at` ou `pix_expires_at`. 409 `pix_unavailable` e 422 `payment_operation_unsupported` (provedor `dev`) mantêm o código de `GET /payments/{id}`; sem código, a tela oferece Buscar o código de novo.

Cartão pendente: a tela mostra Pagar com cartão, um link para `checkout_url` em nova aba, com `rel="noopener noreferrer"`. `checkout_url` só é usada em `https`. O cartão é digitado nessa página, e o site não tem campo de cartão nesse modo. Sem `checkout_url`, que é o caso com `PAYMENT_PROVIDER=dev`, a tela avisa que a página de pagamento não chegou.

| `status` da API | Tela | Consulta |
|---|---|---|
| `pending` | Aguardando pagamento, com o Pix ou o link do cartão | Continua |
| `authorized` | Pagamento em análise | Continua |
| `paid` | Pagamento confirmado | Para |
| `refused` | Pagamento recusado | Para |
| `cancelled` | Venceu ou foi cancelado | Para |
| `refunded` | Pagamento estornado | Para |

A consulta repete a cada 5 s nos 2 primeiros minutos, a cada 10 s até 10 minutos e a cada 30 s até 30 minutos. Depois para e deixa o botão Atualizar status. Cada falha seguida dobra o intervalo, até 60 s. Com a aba oculta não consulta; ao voltar ou reconectar, consulta na hora. Uma consulta por vez.

| Resposta | Tela |
|---|---|
| 401 depois do refresh recusado | Sessão expirada; `AuthGate` abre o login com `next` |
| 403 ou 404 | Pedido não encontrado |
| 422 `cpf_required` | Informe um CPF válido. A tela volta ao comprador e marca o CPF |
| 422 `buyer_invalid` | Os dados do comprador foram recusados. Revise nome, CPF e telefone. A tela volta ao comprador |
| 422 `installments_unavailable` | Parcelamento indisponível. Pague à vista. |
| 422 `payment_method_unavailable` | Esta forma de pagamento está indisponível. Escolha outra. |
| 422 `payment_provider_rejected` | O pagamento foi recusado. Revise os dados e tente de novo. |
| 409 `stock_unavailable`, 422 `insufficient_stock` | Uma peça acabou. Revise a sacola. |
| 422 `cart_empty`, `cart_invalid` | Uma peça não está disponível. |
| 422 `shipping_unavailable` | Escolha a entrega de novo. A tela volta à etapa de entrega |
| 409 `pix_unavailable` | Não há Pix pendente para este pedido. |
| 503 `payment_provider_unavailable`, 422 `payment_provider_unconfigured` ou 503 | Pagamento indisponível agora. Tente mais tarde. |
| 409 com outro código | Este pedido mudou. Revise e conclua de novo. |
| 429 | Muitas tentativas. Aguarde um momento e tente de novo. |
| Outro 5xx, rede ou corpo inválido | A loja não respondeu. Tente de novo em instantes. |

Com `PAYMENT_PROVIDER=dev`, a API não exige CPF e não devolve `checkout_url` nem QR Code real. O site envia o CPF do mesmo jeito.

Dependências na API para a cobrança funcionar de ponta a ponta:

- `PAYMENT_PROVIDER=asaas` com a configuração de `docs/payments/ASAAS.md` do repositório da API. Com `dev`, a cobrança fica `pending` até um webhook assinado com `DEV_PAYMENT_WEBHOOK_SECRET` em `POST /webhooks/payments/dev`; o site não tem esse segredo.
- Peças publicadas na API com variante `can_buy`. O site vende o catálogo da API; o painel pode criar nela as peças de `data.ts` com Enviar catálogo (seção seguinte).
- Para separar vencido de cancelado: um status próprio. Hoje os dois chegam como `cancelled`.
- Cancelamento pelo cliente: não há rota. A tela não oferece cancelar.

#### Catálogo na API

`/admin` mostra `CatalogSyncBoard` entre a home e os pagamentos. Enviar catálogo pede confirmação e chama `syncCatalog`:

1. `GET /admin/categories`. Cada categoria de `features/catalog/data.ts` sem `slug` correspondente vai em `POST /admin/categories` com `slug`, `line`, `name_i18n`, `nav_i18n`, `description_i18n`, `eyebrow_i18n`, `sort_order` e `status: "published"`.
2. Para cada peça de `features/catalog/data.ts`, `GET /admin/products?q={slug}` procura o `slug` exato. Sem peça, `POST /admin/products` cria a peça publicada com todas as variantes. Com peça em outro status, `PATCH /admin/products/{id}` envia `{ status: "published" }`. Depois `GET /admin/products/{id}` lê as variantes, e cada variante local cujas `options` não existem, pela mesma comparação de `normalizeOptions`, vai em `POST /admin/products/{id}/variants`.
3. Variante: `options` iguais às do site, `price_cents` e `compare_at_cents` do site, `sku` `{slug}-{variant id}`, `status: "active"`. Estoque `sob_demanda` ou `null` vira `stock_mode: "on_demand"`; os demais, `tracked` com `initial_qty` igual ao estoque local.

Peça ou variante existente não é alterada. 401 e 403 interrompem o envio. Outra falha em uma peça entra em "Sem envio" no resumo e o envio segue. O resumo informa peças criadas, existentes, variantes e categorias novas.

#### Pagamentos no painel

`/admin` mostra `PaymentsBoard` abaixo do catálogo.

- Pedidos: lista de `GET /admin/orders`, com número, data, total e situação do pagamento. Cancelar pede confirmação e envia `PATCH /admin/orders/{id}/status` com `{ "status": "cancelled" }`. 422 `payment_cancel_refused` vira "O provedor não deixou cancelar. A cobrança pode já estar paga.". 409 `order_paid` vira "Pedido pago. Faça o estorno do pagamento.".
- Transação: o campo Id da transação aceita UUID. Atualizar pagamento chama `POST /admin/payments/transactions/{id}/sync` e mostra situação, forma, valor, tarifa (`fee_cents`), valor líquido (`net_amount_cents`), valor estornado e a hora da consulta. A lista e o detalhe de pedido do admin não trazem o id da transação; o id vem do cliente, da URL `/checkout/payment?txn=` ou do reprocessamento de um evento.
- Estorno: só com papel `superadmin` e transação `paid`. Valor em reais (`23,00`) vira `amount_cents`; vazio estorna o restante. Motivo com 3 a 500 caracteres. Pede confirmação antes de `POST /admin/payments/transactions/{id}/refund`.
- Eventos do webhook: filtro por `provider_error`, `late_payment_needs_refund` ou `unknown_charge`, até 50 por página. Reprocessar aparece para `provider_error` e `unknown_charge` e chama `POST /admin/payments/webhook-events/{id}/reprocess`; a transação devolvida entra no bloco Transação.

Erros do painel com código próprio (`payment_not_refundable`, `refund_amount_invalid`, `refund_installment_unsupported`, `payment_refund_refused`, `event_not_reprocessable`, `payment_sync_unsupported`, `payment_provider_unavailable`) viram frases curtas em `paymentAdminError`; os demais seguem `friendlyAdminError`.

`POST /admin/media/upload` usa `multipart/form-data`, campo `file`, com o mesmo bearer de `apiFetch`. A consulta `folder` vale `home`. A tela lê `{ id, public_url, content_type, byte_size, width, height, folder, created_at }` e usa `public_url` como endereço da imagem. Papel `admin` ou `superadmin` em `GET /me` mantém `/admin` aberta. Sem sessão, 401 ou 403, a rota abre `/account`. Arquivo que não seja JPEG, PNG ou WebP, ou que passe de 5 MB, não sai do navegador.

`PATCH /admin/home/reorder` envia `{ ordered_ids }`, a lista completa. `PATCH /admin/home/sections/{id}` envia só os campos alterados. O `payload` é um objeto por `component_type`: `hero_banner`, `editorial_text`, `image_section`, `product_carousel`, `collection_grid`, `category_section`, `promotional_banner` ou `line_cards`. Texto de bloco é `{ pt, en }`. A resposta não é interpretada como HTML.

Fora da API da loja, `lookupPostalCode` em `features/checkout/services.ts` consulta `serviceRoutes.postalCode` (ViaCEP), chamado por `features/checkout/components/CheckoutView.tsx`. `serviceRoutes.shipping` e `serviceRoutes.payment` estão vazios: sem `NEXT_PUBLIC_PAYMENT_METHODS`, frete é local e pagamento não é enviado. Catálogo, favoritos e contato não chamam a API. Sacola, frete e pedido só chamam a API com a cobrança ligada.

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
- Catálogo: os dois leem a API. O site lê a lista e o detalhe de cada peça depois do login e não chama `/products/{slug}/related`.
- Sacola, favoritos, frete e pedido: o app usa a API. O site usa `localStorage` e cotação local; com a cobrança ligada, envia a sacola, cota o frete e cria o pedido na API ao concluir.
- Pagamento: o site lê `GET /payments/{transaction_id}`. O app não chama essa rota.
- O site chama as rotas `/admin/home`, `/admin/products`, `/admin/categories`, `/admin/collections` e `/admin/media/upload`. O app não chama `/admin`.
- Webhooks não são chamados por nenhum dos dois clientes.

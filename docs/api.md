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

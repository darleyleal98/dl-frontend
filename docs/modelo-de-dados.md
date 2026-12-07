# Modelo de dados

Esquema PostgreSQL da loja Darley Leal. Acompanha `arquitetura.md` e `api.md`. O modelo reproduz o catálogo que existe em `features/catalog/data.js`: produto com variantes, ficha variável por categoria e dois modos de estoque.

## 1. Convenções

- Chave primária `id`, inteira ou UUID, por tabela. `slug` é chave natural de leitura pública.
- Valores monetários em centavos, coluna inteira com sufixo `_cents`.
- `created_at` e `updated_at` em toda tabela, em UTC.
- Publicação por coluna booleana `published`; não há exclusão física de produto.
- Enumerações gravadas como texto restrito por constraint.
- Toda migração é versionada em Alembic e roda antes do processo novo atender tráfego.

## 2. Catálogo

### `categories`

| Coluna | Tipo | Observação |
|---|---|---|
| `slug` | texto único | usada na URL `/category/{slug}` |
| `line` | texto | `casa` ou `vestuario` |
| `line_label` | texto | rótulo da linha no caminho de navegação |
| `eyebrow` | texto | linha acima do título da listagem |
| `name` | texto | título da listagem e metadados |
| `nav` | texto | rótulo no menu e no rodapé |
| `description` | texto | linha de apoio |
| `image`, `image_alt` | texto | capa da categoria |
| `filters` | JSON | chaves de faceta exibidas no diálogo de filtros |
| `position` | inteiro | ordem de exibição no menu, no rodapé e na home |

### `products`

| Coluna | Tipo | Observação |
|---|---|---|
| `slug` | texto único | URL `/product/{slug}` |
| `name`, `descriptor`, `short`, `description` | texto | textos da ficha |
| `category_id` | FK `categories` | |
| `badge` | texto nulo | selo editorial |
| `featured_rank` | inteiro | ordenação de destaque |
| `published` | booleano | produto não publicado não aparece em rota pública |

Preço não existe nesta tabela.

### `product_images`

`product_id`, `url`, `alt`, `position`. A primeira posição é a capa do card.

### `product_specs`

`product_id`, `label`, `value`, `position`. A ficha mostra apenas os blocos que a peça declara: materiais, fragrância, composição, volume, dimensões, uso, cuidados, caimento.

### `product_facets`

`product_id`, `key`, `value`. Pares consumidos pelos filtros. Uma camisa declara várias cores e tamanhos; uma vela declara tipo e volume.

### `variants`

| Coluna | Tipo | Observação |
|---|---|---|
| `product_id` | FK `products` | |
| `sku` | texto único | |
| `options` | JSON | `{ "Volume": "150 ml" }` ou `{ "Cor": "Marfim", "Tamanho": "M" }` |
| `price_cents` | inteiro | preço vigente da variante |
| `compare_at_cents` | inteiro nulo | coluna presente, sem uso no lançamento |
| `stock_mode` | texto | `unidade` ou `sob_demanda` |
| `stock` | inteiro nulo | obrigatório no modo unidade, nulo no modo sob demanda |
| `lead_days` | inteiro nulo | obrigatório no modo sob demanda |
| `weight_grams`, `length_cm`, `width_cm`, `height_cm` | inteiro nulo | insumo de cotação de frete |

Constraint: `stock_mode = 'unidade'` exige `stock` não nulo e `lead_days` nulo; `stock_mode = 'sob_demanda'` exige o inverso.

O preço de vitrine é o menor `price_cents` entre as variantes compráveis do produto, equivalente a `priceOf` no frontend.

### `product_relations`

`product_id`, `related_product_id`, `position`. Alimenta "Peças próximas".

## 3. Contas

### `accounts`

| Coluna | Tipo | Observação |
|---|---|---|
| `provider` | texto | `google`, `apple` ou `microsoft` |
| `provider_uid` | texto | identificador externo; único junto com `provider` |
| `name`, `email` | texto | entregues pelo provedor |
| `role` | texto | `cliente`, `user` ou `admin` |

Não há coluna de senha. O papel mora nesta tabela; não existe tabela separada de administrador.

| Papel | Permissão |
|---|---|
| `cliente` | próprios pedidos e endereços |
| `user` | leitura de pedido e ajuste de estoque |
| `admin` | catálogo, preço, estoque, pedido, frete e contas internas |

### `addresses`

`account_id`, CEP, logradouro, número, complemento, bairro, cidade, UF. Reutilizável pelo cliente. O pedido guarda cópia, não vínculo vivo.

## 4. Pedido

Não existe carrinho no servidor. A sacola permanece no navegador até o envio do pedido, que exige conta com papel `cliente`.

### `orders`

| Coluna | Tipo | Observação |
|---|---|---|
| `code` | texto único | formato `DL-` mais identificador |
| `account_id` | FK `accounts` | |
| endereço copiado | texto | CEP, logradouro, cidade, UF |
| `subtotal_cents`, `shipping_cents`, `total_cents` | inteiro | gravados pelo servidor |
| `status` | texto | `aguardando_pagamento`, `pago`, `em_separacao`, `enviado`, `cancelado`, `expirado` |
| `reserved_until` | timestamp nulo | prazo da reserva de unidades |

### `order_items`

`order_id`, `variant_id`, e a cópia histórica: nome do produto, descritor, rótulo da variante, `unit_price_cents`, `qty`, `line_total_cents`, `lead_days` quando a peça é sob demanda.

### `payments`

`order_id`, `provider`, `provider_payment_id`, `method` (`pix`, `boleto`, `cartao`), `amount_cents`, `status`, datas de criação e de confirmação. Nenhuma coluna de número, validade ou código de cartão.

### `shipments`

`order_id`, modalidade, `shipping_cents`, status, `tracking_code` quando existir.

### `shipping_rates`

`region` ou `uf`, `price_cents`, `days`. Tabela consultada no checkout e editável no painel. UF sem faixa cadastrada impede a conclusão do pedido.

## 5. Estoque

### `stock_movements`

`variant_id`, `delta`, `reason` (`pedido`, `expiracao`, `ajuste`), `reference`, `created_at`. Cada baixa ou devolução de saldo grava um movimento, na mesma transação da mudança de `variants.stock`.

Regras:

- Modo unidade: a quantidade pedida não passa de `stock`. O pedido reserva o saldo e grava movimento com motivo `pedido`.
- Modo sob demanda: não há saldo a reservar. `lead_days` é copiado para a linha do pedido.
- Reserva sem pagamento confirmado expira em 48 horas, devolve o saldo com motivo `expiracao` e muda o pedido para `expirado`.
- Pagamento recusado não altera saldo.

## 6. Casos de verificação

Calça, variante "Tan Brown, 40", modo unidade, saldo 1, preço único:

- `order_items` grava nome, rótulo "Tan Brown, 40", preço unitário e quantidade.
- O pagamento confirmado consolida a baixa de uma unidade.

Vela sob demanda, 180 g, `lead_days` 5:

- Não há saldo a baixar.
- `lead_days` aparece no pedido antes da confirmação.
- O prazo de entrega soma 5 dias à faixa de `shipping_rates`.

## 7. Fora do esquema

Carrinho de servidor, cupom, kit, cashback, campanha, avaliação de produto e subcategoria não têm tabela neste modelo.

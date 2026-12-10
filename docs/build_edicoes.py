#!/usr/bin/env python3
"""Gera PDF e DOCX por camada em ~/Downloads/dl. Não grava Markdown."""

import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_docs as bp

CHROME = bp.CHROME
DEST = Path("/Users/user/Downloads/dl")

DOCS = {
    "api-backend": (
        "API e backend",
        r"""
A API é a única que confirma preço, estoque, frete cobrado, pagamento e permissão. O navegador e o aplicativo Android apresentam a experiência. Nenhum dos dois decide o valor cobrado.

Status: a API ainda não existe neste repositório. Este documento especifica a camada a implementar.

## 1. Fronteira

FastAPI em `api/`, no mesmo repositório do Next.js. PostgreSQL é a fonte de verdade. Firebase não entra em paralelo. Segredos ficam em variável de ambiente. A chave privada do gateway não vai para o cliente. O cliente recebe só a chave pública, na etapa de pagamento.

```
Cliente (site ou Android)
  → HTTPS / JSON
  → FastAPI
  → PostgreSQL
  → object storage, gateway, e-mail
```

Ambientes: desenvolvimento, homologação e produção.

## 2. Conta e papéis

A home abre sem sessão. Favoritar e continuar a compra exigem sessão: sem tokens válidos o navegador abre `/account?next=`. O link Conta abre a conta, sem o formulário de entrada. O pedido também exige sessão. Entrada por e-mail/senha ou Google. A API guarda a conta. Não guarda senha do provedor social.

| Papel | Permissão |
|---|---|
| `cliente` | Compra, endereços e os próprios pedidos |
| `user` | Lê pedidos e ajusta estoque. Não altera preço nem contas |
| `admin` | Catálogo, preço, estoque, pedido, frete e contas internas |

No lançamento há uma pessoa admin. O papel `user` existe no modelo e ainda não tem operador.

## 3. Regras de negócio

1. O corpo do pedido não envia preço. Se enviar, a API ignora.
2. Preço unitário é o da variante no banco, no momento da compra. Um preço por variante no lançamento. Sem cupom, kit, cashback ou campanha.
3. Estoque mora na variante. Modo `unidade`: a quantidade não passa do saldo. Modo `sob_demanda`: não há saldo. O prazo de feitura entra no pedido.
4. Unidade reservada sem pagamento volta em 48 horas e o pedido expira.
5. Sob demanda não baixa estoque. O prazo de feitura soma ao prazo do frete.
6. Cartão não transita pela API. O gateway cobra. O webhook, com assinatura válida e idempotente, é quem marca `pago`.
7. UF sem faixa de frete cadastrada não conclui o pedido.
8. Texto de erro é curto, em português, sem exclamação e sem superlativo.

## 4. Catálogo que a API publica

Roupa varia por cor e tamanho. A grade numérica e a grade de letras convivem. Cada peça declara a sua. Vela não tem matriz de cor. Leva conteúdo, propriedades, como usar e ingredientes. Volume só onde a peça já tem volume.

Produto não publicado não aparece. Peças próximas saem de `product_relations`. Mais vendidos usa unidades pagas. Sem pedidos, a ordenação de destaque permanece.

| Método | Caminho | Uso |
|---|---|---|
| GET | `/categories` | Menu e linhas |
| GET | `/categories/{slug}` | Capa da categoria |
| GET | `/products` | Grade, com categoria, ordenação, filtro e busca |
| GET | `/products/{slug}` | Ficha, variantes, especificações e imagens |
| GET | `/products/{slug}/related` | Peças próximas |
| GET | `/search?q=` | Busca por nome e categoria |

## 5. Pedido

Não há carrinho no servidor. A sacola fica no cliente até o envio.

| Método | Caminho | Uso |
|---|---|---|
| POST | `/orders` | Exige cliente. Recebe `variant_id` e quantidade, endereço e UF. Recalcula preço e frete |
| GET | `/me/orders` | Pedidos da conta |
| GET | `/orders/{code}` | Detalhe, só da conta dona |
| POST | `/orders/{code}/payments` | Cria a cobrança no gateway depois do pedido gravado |
| POST | `/webhooks/payments` | Confirmação. Valida assinatura. Não duplica baixa |

Status do pedido: `aguardando_pagamento`, `pago`, `em_separacao`, `enviado`, `cancelado`, `expirado`.

## 6. Pagamento

Requisitos do provedor: Pix, boleto e cartão com campos seguros no cliente, e webhook assinado. Provedor e credenciais vêm de variável de ambiente. Trocar o provedor altera adaptador e webhook, não o modelo de pedido. Carteiras como Apple Pay e Google Pay operam por cima do provedor.

`POST /orders/{code}/payments` cria a cobrança do pedido já gravado. O webhook valida assinatura, é idempotente por identificador externo e só então marca `pago`. Número, validade e código de cartão não são aceitos por nenhuma rota. Parcelamento, quando existir, é linha factual.

## 7. Frete

O valor vem de `shipping_rates`, por região ou UF, com valor em centavos e prazo em dias, editável pelo painel. A origem é declarada por variável de ambiente. UF sem faixa cadastrada responde `entrega_indisponivel` e não conclui o pedido. A peça sob demanda soma `lead_days` ao prazo da faixa. `variants` guarda peso e dimensão, para cotação por transportadora não remodelar o catálogo.

## 8. Admin

| Método | Caminho | Papel |
|---|---|---|
| GET, POST | `/admin/products` | admin |
| PATCH | `/admin/products/{id}` | admin |
| POST | `/admin/products/{id}/images` | admin |
| PATCH | `/admin/variants/{id}` | admin para preço. admin e user para estoque |
| GET | `/admin/orders` | admin e user |
| PATCH | `/admin/orders/{code}` | admin para status. user não muda preço |
| GET, PUT | `/admin/shipping-rates` | admin |

A entrada do painel usa o mesmo Google, Apple ou Microsoft. A rota só abre se o papel for interno.

## 9. Pasta e etapas

```
api/
  app/main.py
  app/api/
  app/services/
  app/models/
  app/schemas/
  alembic/
  tests/
  seed/catalog.json
```

1. Fundação: FastAPI, health, CORS, Alembic, Pytest, Docker do Postgres.
2. Catálogo público e carga das 14 peças demonstrativas.
3. Conta, pedido e estoque nos dois modos.
4. Papel admin e user.
5. Pagamento, com webhook idempotente.
6. Frete por faixa, com origem configurada.
7. E-mail de pedido recebido, pagamento confirmado e envio.

Não entra nesta camada: cupom, carrinho de servidor, senha própria, segundo banco, antifraude próprio.
""",
    ),
    "bd": (
        "Banco de dados",
        r"""
PostgreSQL é a única fonte de verdade de catálogo, conta, estoque e pedido. O site e o Android leem e gravam pela API. Nenhum dos dois guarda o preço que será cobrado.

Status: o banco ainda não existe neste repositório. O esquema abaixo é a especificação a migrar.

## 1. Onde vive

Postgres local sobe com Docker, fora do ciclo do Next.js. Migração com Alembic. Três ambientes: desenvolvimento, homologação e produção. Backup diário em produção e um ensaio de restauração antes do lançamento.

Não há Firebase, não há carrinho de servidor e não há tabela de cupom.

## 2. Conta

`accounts`

- provedor: `google`, `apple` ou `microsoft`
- identificador externo, nome, e-mail
- papel: `cliente`, `user` ou `admin`
- sem coluna de senha

`addresses`

- endereços do cliente, reutilizáveis
- o pedido guarda cópia do endereço. Não aponta para um registro que possa mudar depois

## 3. Catálogo

`categories`

- `slug`, `line` (`casa` ou `vestuario`), `line_label`, `name`, `nav`, `description`
- imagem, texto alternativo e a definição dos filtros

`products`

- `id`, `slug`, `name`, `descriptor`, `short`, `description`
- categoria, `badge`, `featured_rank`, `published`
- sem preço nesta tabela

`product_images`

- URL, texto alternativo, ordem

`product_specs`

- ficha que só aparece quando existe: composição, fecho, fragrância, ingredientes, como usar, propriedades, dimensões, cuidados, sugestão de uso
- rótulo, valor, ordem

`product_facets`

- pares de filtro. Roupa: cor e tamanho. Vela: tipo e conteúdo, sem cor

`variants`

- `id`, `sku`, `options` em JSON. Exemplo de roupa: cor Tan Brown e tamanho 40. Exemplo de vela: 180 g
- `price_cents`. Um preço no lançamento
- `compare_at_cents` existe e fica nulo. Evita remodelar se um dia houver preço comparado
- `stock_mode`: `unidade` ou `sob_demanda`
- `stock` inteiro no modo unidade. Nulo no modo sob demanda
- `lead_days` no modo sob demanda
- `weight_grams`, largura, altura e profundidade, para uma cotação futura de frete

`product_relations`

- peças próximas, com ordem

A grade numérica (34 a 44) e a grade de letras (P, M, G) são valores de tamanho. Não são tabelas diferentes.

## 4. Pedido e estoque

`orders`

- código público `DL-` mais identificador
- conta que comprou
- cópia do endereço: CEP, logradouro, cidade, UF
- `subtotal_cents`, `shipping_cents`, `total_cents`
- status: `aguardando_pagamento`, `pago`, `em_separacao`, `enviado`, `cancelado`, `expirado`

`order_items`

- cópia do nome, do descritor, do rótulo da variante, do preço unitário, da quantidade e do total da linha
- referência à variante
- modo de estoque daquele momento e, se houver, o prazo de feitura

`stock_movements`

- variante, delta, motivo (`pedido`, `expiracao`, `ajuste`), referência, data
- só existe movimento no modo unidade

`payments`

- provedor, id externo, método (`pix`, `boleto`, `cartao`), valor, status, datas
- nenhuma coluna de número, validade ou código de cartão

`shipments`

- modalidade, valor, status, código de rastreio quando houver

`shipping_rates`

- região ou UF, valor em centavos e prazo em dias
- consultada no checkout e editável pelo painel

## 5. Exemplos

Calça, cor Tan Brown, tamanho 40, modo unidade, saldo 1:

- a linha do pedido guarda o nome, “Tan Brown, 40” e o preço da hora
- o pagamento aprovado baixa essa unidade
- 48 horas sem pagamento devolvem a unidade e marcam o pedido como expirado

Vela sob demanda, 180 g, cinco dias de feitura:

- `stock` nulo, `lead_days` 5
- não há baixa
- o prazo de envio soma esses cinco dias à faixa de frete

## 6. Integridade

- preço cobrado só sai de `variants.price_cents`
- pedido de visitante não existe. `orders` exige conta
- peça não publicada não entra em consulta pública
- exclusão de produto publicado é lógica (`published` falso), para o histórico do pedido continuar legível
- favoritos não têm tabela. Ficam no aparelho
- cupom não tem tabela neste ciclo

## 7. Carga inicial

As 14 peças demonstrativas de `features/catalog/data.ts` viram `api/seed/catalog.json` e entram por migração de carga. Conferir variantes, saldo e o fato de o preço comparado do lançamento permanecer nulo. Depois da conferência, o arquivo TypeScript deixa de alimentar a loja.
""",
    ),
    "frontend": (
        "Frontend",
        r"""
A loja pública já existe em Next.js 15 e React 19. Esta peça descreve o que a tela é hoje e o que ela passa a fazer sem decidir preço, estoque ou pagamento.

Status: vitrine em Next.js 15. A conta autentica pela API. Papel `admin` ou `superadmin` abre `/admin`, grava os blocos da home na API e envia imagem em `POST /admin/media/upload?folder=home`. A home pública lê `GET /home` e, sem seções publicadas, mantém a composição estática. Catálogo e sacola do site continuam locais.

## 1. O que já está no ar

CSS próprio, catálogo em `features/catalog/data.ts`, 14 peças demonstrativas, preço em centavos, frete ilustrativo de R$ 32,00. `app/` só declara a rota. `features/` guarda a função. Funções em `features/*/actions.ts` validam busca, contato, conta e o checkout no navegador. O teste público é a exportação estática em `https://darleyleal98.github.io/dl-frontend/`.

| Caminho | Função hoje |
|---|---|
| `app/` | Rotas, metadados, loading, erro e 404 |
| `features/shell/providers.tsx` | Sacola e favoritos |
| `features/catalog/queries.ts` | Única leitura do catálogo |
| `shared/format.ts` | Preço, estoque e totais |
| `public/images/` | Fotos locais |

Rotas: `/`, `/house`, `/category/[slug]`, `/product/[slug]`, `/search`, `/favorites`, `/cart`, `/checkout`, `/account`, `/preferences`, `/preferences/appearance`, `/preferences/language`, `/about`, `/curation`, `/contact`, `/policies`, `/admin`. Os segmentos ficam em inglês. O texto renderizado fica em português. `/admin` permanece aberta com papel `admin` ou `superadmin` vindo de `GET /me`. Sem sessão, 401, 403 ou outro papel, abre `/account`. A ordem dos blocos da home segue `PATCH /admin/home/reorder`.

No navegador: `dl-cart`, `dl-favorites`, `dl-conta`, `dl-mensagens`, `dl-cookies`, `dl-theme`, `dl-language`, `dl-layout`. Sol e lua ficam na tela Aparência e gravam `light` ou `dark`. Idioma grava `pt` ou `en` e troca o texto da interface. `dl-layout`, quando existe, guarda a ordem do menu; sem a chave, o cabeçalho usa a ordem de `features/shell/layout.ts`. No escuro, fundo espresso, texto marfim, secundário areia, faixa nogueira. Camel segue ponto, filete e foco. A home e a vitrine abrem sem sessão. O link Conta abre a conta, sem o formulário. O formulário de e-mail/senha ou Google só aparece com `next`. A senha não é gravada. Favoritar e o Continuar da sacola, sem sessão, abrem o login e depois voltam à rota pedida. A entrada sem `next` abre a home. O primeiro cadastro na home mostra a carta de confirmação. Na tela de login e de criar conta, o menu, a busca, a sacola e o rodapé ficam ocultos. `dl-conta` guarda e-mail, papel e, quando houver, provedor e nome. A conta autentica pela API. Papel `admin` vê Administração no fim do menu. O contato não envia. O checkout tem quatro etapas: comprador, endereço, entrega e pagamento. O frete do resumo entra depois da modalidade. A cotação local é Padrão, R$ 32,00, 5 dias, somados à feitura. O pagamento só parte quando `serviceRoutes.payment` está preenchido; a confirmação então mostra o código Pix ou o boleto devolvido. A tela final mostra o pedido, a entrega e o agradecimento. Nenhuma carta é enviada. A URL usa o slug. A sacola resolve por `id`. A grade tem filtros em menu, troca entre lista e grade por ícone, e ordenação, inclusive mais vendidos. A busca é só a do cabeçalho. A ficha traz detalhes e características. Cor, tamanho e volume abrem ao clicar. A vela Vetiver está sob encomenda, com 5 dias de feitura.

## 2. Marca na tela

Paleta: Ivory `#F3EBDD`, Sand `#D9C6AB`, Espresso `#3C3028`, Walnut `#795B43`, Camel `#B58C65`. Camel é ponto, filete e foco. Nunca texto corrido.

Tipografia de tela: Jost, no lugar da Futura PT, até existir licença web. Jost não redesenha o monograma. O SVG de `features/shell/components/Logo.tsx` é o contorno do manual: Futura Medium redesenhada, letras espresso e ponto camel.

Voz: português, frase curta, sem exclamação, sem superlativo, sem emoji. Unidades com espaço: `150 ml`, `180 g`.

Não entram na interface, mesmo tendo aparecido em referências de outras lojas: cashback, “por tempo limitado”, “exclusivo”, “melhor custo-benefício”, selo de economia e “quem viu também comprou”. Peças próximas continuam com esse nome.

## 3. Vitrine

A grade da categoria ganha filtros em menu, troca entre lista e grade por ícone, e ordenação por nome, menor preço, maior preço e mais vendidos. Mais vendidos usa unidades pagas. Enquanto não houver pedido, cai para o destaque. A busca é uma só, a do cabeçalho.

A home e o rodapé continuam com as duas linhas, Casa e Vestuário. O menu é um painel à esquerda. O botão, a busca e a sacola ficam na barra em qualquer largura. Na tela de login e de criar conta, os três saem da barra. Os títulos são Menu, Minha conta e Sobre. Menu lista Início, Novidades, Vestir, Casa, Velas, Fragrâncias e Decoração. Minha conta lista Preferências, Favoritos e Sacola. A tela Preferências reúne Informações da conta, Aparência e Idioma. Sobre lista Contato e Informações. Com papel `admin` ou `superadmin`, Administração aparece no fim e abre `/admin`, onde os blocos da home se criam, reordenam e publicam. Abaixo de 900 px a barra não mostra conta nem favoritos.

O rodapé tem os grupos Explorar, Minha conta, A marca e Atendimento: duas colunas no celular e quatro a partir de 900 px. Um filete separa a base. O ícone do Instagram fica à esquerda, seguido do monograma e do ano, em tipo menor. O endereço fica em `features/shell/social.ts`. Privacidade, Termos e Cookies ficam à direita. O aviso abre no primeiro login, quando `dl-cookies` ainda não existe, e pelo link Cookies. O aviso tem três saídas, continuar sem aceitar, preferências e aceitar, e guarda a escolha em `dl-cookies`. Necessários ficam travados. Medição de uso é opcional.

## 4. Ficha

A ficha mostra detalhes e características. Na peça sob demanda, o prazo de feitura continua na ficha.

Roupa: cor, tamanho, descrição, sugestão de uso, detalhes da peça e detalhes técnicos. Tamanhos 34 a 44 e P, M, G são a grade daquela peça, não um componente diferente.

Vela: texto, propriedades, conteúdo, como usar e ingredientes. Sem seletor de cor. Volume só no difusor e onde já existir.

Um preço por variante. Sem preço riscado no lançamento.

## 5. Conta, sacola e checkout

A pessoa navega sem conta. A sacola guarda `variant_id` e quantidade neste navegador. Favoritos continuam locais.

O checkout pede entrada com Google, Apple ou Microsoft antes de criar o pedido. Não há senha. Não há compra de visitante. O formulário pede endereço. O frete vem da faixa cadastrada para a UF. A peça sob demanda mostra o prazo antes do envio.

O cliente de pedido, frete e pagamento ainda não existe. `features/catalog/queries.ts` troca o miolo pela API e as páginas permanecem. O navegador não envia preço. Campos de número de cartão saem da tela. O cartão fica no SDK do gateway.

Parcelamento, se o gateway oferecer, é uma linha factual. Sem selo.

## 6. O que a tela não decide

Preço vigente, saldo, prazo de frete, status de pagamento e papel de acesso vêm da API. Ausência da API em homologação e produção é erro visível. Não há segundo catálogo escondido no navegador.

O painel `/admin` usa os mesmos tokens. Sem gráfico decorativo. Admin e superadmin editam os blocos da home. Preço e estoque não passam por essa tela.

## 7. Ordem no frontend

1. Separar `id` e `slug`. Incluir lista, grade, filtros em menu, ordenação e as duas abas. Feito.
2. Quando a API de catálogo existir, trocar `features/catalog/queries.ts`.
3. Quando a conta existir, o checkout exige Google, Apple ou Microsoft.
4. Quando o pedido existir, a confirmação sobrevive a um recarregamento e fica ligada à conta.
5. Quando o gateway existir, Pix, boleto e cartão substituem o formulário ilustrativo.

Políticas públicas continuam provisórias até a revisão. Enquanto o texto for provisório, a produção não cobra.
""",
    ),
    "app-mobile-android": (
        "App Android",
        r"""
O aplicativo Android é outro cliente da mesma API. Não tem banco próprio, não recalcula preço e não guarda cartão. O lançamento do site não espera o app. O app começa quando o contrato de catálogo, conta e pedido estiver estável.

Status: ainda não há código Android. Este documento fecha a direção para quando a construção começar.

## 1. Stack

Kotlin e Jetpack Compose. Tema próprio com a paleta da DL., sem o visual padrão de um kit genérico. Cliente HTTP para a API. DataStore para sacola e favoritos. Credential Manager para a entrada.

Versão mínima sugerida: Android 8 (API 26). Um módulo de aplicativo, sem flavor de loja branca.

| Token | HEX | Uso |
|---|---|---|
| Ivory | `#F3EBDD` | Fundo |
| Sand | `#D9C6AB` | Faixa |
| Espresso | `#3C3028` | Texto |
| Walnut | `#795B43` | Texto secundário |
| Camel | `#B58C65` | Ponto, filete e foco |

Tipografia: Jost, a mesma alternativa digital do site, até a Futura PT ter licença. O monograma é o mesmo contorno do site, o do manual.

## 2. As mesmas regras da casa

Português, frase curta, sem exclamação e sem superlativo. Casa e Vestuário, sem submarca. Roupa varia por cor e tamanho. Vela leva conteúdo, uso e ingredientes, sem matriz de cor.

Fora da interface: cashback, contagem, “exclusivo”, “melhor custo-benefício” e “quem viu também comprou”. A seção equivalente se chama Peças próximas.

Um preço por variante. Sem cupom no lançamento. Parcelamento, se o gateway oferecer, é uma linha factual.

## 3. Telas

1. Início, com as linhas e as peças em destaque.
2. Categoria, com busca, lista ou grade, e ordenação por nome, preço e mais vendidos.
3. Ficha, com galeria, variantes, quantidade e detalhes e características.
4. Sacola.
5. Entrada, obrigatória antes do pedido.
6. Endereço e frete.
7. Pagamento, pelo SDK do gateway. O número do cartão não passa pelo app.
8. Pedido `DL-…`, ligado à conta.
9. Conta, com endereços e pedidos.
10. Favoritos locais.

A navegação cabe no polegar. Botões com área confortável. A galeria não comprime a peça a ponto de perder a textura.

## 4. Conta no Android

Google, Apple e Microsoft, os três. Sem senha da loja. No Android, Google entra pelo Credential Manager. Apple e Microsoft entram pelo fluxo seguro de navegador que devolve o identificador à API. A primeira entrada cria a conta com papel `cliente`.

O app não abre o painel admin.

## 5. Dados no aparelho

Sacola: `variant_id` e quantidade, até o envio do pedido. Favoritos: ids de produto. Nenhum preço autoritativo. Se a API disser que a unidade acabou, a sacola acompanha.

Peça sob demanda mostra `lead_days` antes da confirmação e não promete saldo.

## 6. Contrato que o app consome

Os mesmos caminhos da API: categorias, produtos, busca, peças próximas, `POST /orders`, `GET /me/orders`, pagamento e cotação de frete. O corpo do pedido não envia preço.

O app usa o SDK Android do provedor de pagamento configurado. Trocar o provedor muda o SDK, não a tela de pedido.

## 7. Quando construir

1. Congelar o contrato público da API.
2. Abrir o módulo Android com tema, navegação e catálogo somente leitura.
3. Sacola local e ficha com variantes.
4. Entrada com os três provedores e checkout.
5. Pagamento e pedido, depois que o site já cobrar em homologação.
6. Revisão em telefone pequeno e em um aparelho maior, com leitor de tela.

Não entra no app: banco local de catálogo, cupom, cashback, painel administrativo e uma segunda regra de estoque.
""",
    ),
}


def emit(folder, title, text):
    target = DEST / folder
    target.mkdir(parents=True, exist_ok=True)
    blocks = bp.parse(text)
    cover, grouped = bp.chapters(blocks)
    html_path = Path(f"/tmp/dl-{folder}.html")
    html_path.write_text(bp.build_html(cover, grouped, doc_title=title), encoding="utf-8")
    pdf = target / f"{folder}.pdf"
    docx = target / f"{folder}.docx"
    bp.build_docx(cover, grouped, title, docx)
    if not Path(CHROME).exists():
        sys.exit("Google Chrome não encontrado.")
    subprocess.run(
        [
            CHROME,
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={pdf}",
            html_path.as_uri(),
        ],
        check=True,
    )
    html_path.unlink(missing_ok=True)
    print(pdf)
    print(docx)


def main():
    DEST.mkdir(parents=True, exist_ok=True)
    for folder, (title, text) in DOCS.items():
        emit(folder, title, text)


if __name__ == "__main__":
    main()

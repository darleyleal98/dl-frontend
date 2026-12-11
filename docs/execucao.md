# Plano de execução

Sequência de implantação da loja Darley Leal, da vitrine atual até a operação cobrando de verdade. Cada etapa declara objetivo, passos, limite de escopo e critério de aceite. Acompanha `arquitetura.md`, `modelo-de-dados.md` e `api.md`.

## 1. Etapa 1 — Frontend preparado

Estado: concluída.

Objetivo: a sacola operar por `id` independente do `slug` e a vitrine ter a leitura final de listagem e ficha.

Passos:

1. `features/catalog/queries.ts` expõe busca por `id`, distinta de `getProduct(slug)`.
2. `useStore()` resolve sacola e favorito por `id`.
3. URLs públicas usam `slug`.
4. A listagem tem filtros em menu, alternância entre grade e lista por ícone, e ordenação por destaque, mais vendidos, menor preço, maior preço e nome.
5. A ficha tem as abas Descrição e Trocas e devoluções; cor, tamanho e volume abrem por clique; variação de valor único não gera controle.
6. A busca do cabeçalho abre com o catálogo inteiro, estreita a lista a cada caractere e tem filtro por categoria e faixa de preço.

Critério de aceite: uma peça com `id` diferente do `slug` entra na sacola, e listagem, ficha e busca operam sem erro de cliente.

## 2. Etapa 2 — Fundação da API

Estado: não iniciada.

Objetivo: processo, banco e migração vazios, prontos para a primeira tabela.

Passos:

1. Criar `api/` com FastAPI, Pydantic, SQLAlchemy, Alembic e Pytest.
2. Adicionar `docker-compose.yml` com PostgreSQL, independente do ciclo do Next.
3. Configurar por variável de ambiente: URL do banco, origem CORS e segredo de sessão administrativa.
4. Expor `GET /health` com estado do processo e do banco.
5. Criar a primeira migração e o teste do health.
6. Documentar no `README.md` os comandos de banco, API e teste.

Fora da etapa: produto, pedido, pagamento, painel.

Critério de aceite: a API sobe local, responde `/health` e o banco aceita migração em ambiente limpo.

## 3. Etapa 3 — Catálogo no servidor

Estado: em andamento. Passos 5 e 6 implementados no site: `features/catalog/remote.ts` lê `GET /categories`, `GET /products` e `GET /products/{slug}` com sessão, e `queries.ts` serve esse catálogo às páginas com as mesmas assinaturas. Sem API, a tela mostra "Não foi possível carregar as peças." com Tentar de novo. As categorias da marca em `data.ts` seguem no menu, no rodapé e nas linhas da home. Pendente para o aceite: filtros por faceta nas categorias da API e peças próximas lidas de `/products/{slug}/related`.

Objetivo: a vitrine ler do PostgreSQL o mesmo conteúdo que hoje lê do arquivo local.

Passos:

1. Migrar as tabelas de catálogo descritas em `modelo-de-dados.md`.
2. Exportar `features/catalog/data.ts` para `api/seed/catalog.json` e implementar a carga inicial, conferindo as 14 peças, variantes e saldos.
3. Implementar as rotas públicas de catálogo de `api.md`. Produto não publicado responde 404.
4. Calcular o preço de vitrine pelo menor preço de variante comprável.
5. Trocar o corpo de `features/catalog/queries.ts` para consumir a API, preservando as assinaturas. Páginas e componentes não mudam.
6. Em homologação e produção, ausência da API é erro visível; não há catálogo de reserva no navegador.
7. Depois da conferência de home, quatro categorias, uma vela, uma peça com matriz de cor e tamanho e a busca, `features/catalog/data.ts` deixa de alimentar a aplicação.

Fora da etapa: edição pelo painel, pedido, pagamento.

Critério de aceite: as rotas públicas atuais apresentam o catálogo do banco, com filtro, ordenação, variantes e peças próximas.

## 4. Etapa 4 — Pedido e estoque

Estado: não iniciada.

Objetivo: fechar uma compra de cliente autenticado com valores recalculados no servidor, antes de qualquer cobrança.

Passos:

1. Implementar entrada por Google, Apple e Microsoft, criando a conta no primeiro acesso com papel `cliente`.
2. Migrar `accounts`, `addresses`, `orders`, `order_items` e `stock_movements`.
3. O checkout exige sessão antes de enviar o pedido.
4. Implementar `POST /orders` com a ordem de validação de `api.md`.
5. Responder o código `DL-…`. A confirmação fica ligada à conta e sobrevive a recarregamento.
6. Reserva sem pagamento expira em 48 horas, devolve saldo e marca `expirado`.
7. O resumo declara que o pagamento ainda não é processado.

Fora da etapa: provedor de pagamento, e-mail, painel.

Critério de aceite: uma compra de teste reduz o saldo de uma peça por unidade, aceita peça sob demanda sem baixar saldo e recusa preço enviado pelo navegador.

## 5. Etapa 5 — Painel administrativo

Estado: não iniciada.

Objetivo: a operação diária acontecer sem editar código nem banco.

Passos:

1. Proteger `/admin` por papel: preço, publicação e contas só para `admin`; estoque e leitura de pedido também para `user`.
2. A entrada do painel usa o mesmo provedor de identidade e só abre para papel interno.
3. Construir no Next o grupo `/admin` com os tokens da marca: ficha da peça, imagens, estoque e pedidos.
4. Envio de imagem grava arquivo no object storage e URL com texto alternativo no banco.
5. Ajuste de estoque grava `stock_movements`.
6. Publicar e despublicar refletem na vitrine sem novo deploy.
7. O primeiro acesso interno é criado por comando de terminal, não por cadastro aberto.

Fora da etapa: cupom, gráfico, senha própria.

Critério de aceite: uma pessoa autorizada inclui uma peça, troca uma imagem, ajusta um saldo e acompanha o pedido da etapa 4 sem apoio de desenvolvimento.

## 6. Etapa 6 — Pagamento

Estado: não iniciada.

Objetivo: o status `pago` nascer apenas de confirmação autenticada do provedor.

Passos:

1. Migrar `payments`.
2. O checkout chama `POST /orders/{code}/payments` depois de o pedido existir.
3. Cartão usa campos seguros do SDK do provedor; os campos atuais de número, validade e código saem do formulário.
4. Pix apresenta o código gerado pelo provedor; boleto, o link. Parcelamento, quando existir, aparece como linha factual.
5. O webhook valida assinatura, é idempotente e consolida a baixa de estoque.
6. Pagamento recusado não altera saldo; a reserva segue a regra de 48 horas.
7. Homologação usa credenciais de teste, separadas da produção.

Fora da etapa: segundo provedor, parcelamento condicional, antifraude próprio.

Critério de aceite: um pagamento de teste aprova, recusa e chega duplicado, e o estoque muda apenas no cenário aprovado.

## 7. Etapa 7 — Frete e avisos

Estado: não iniciada.

Objetivo: o valor de entrega sair de `shipping_rates` e o comprador receber aviso por e-mail.

Passos:

1. Migrar `shipping_rates` com região ou UF, valor e prazo, e cadastrar a origem por variável de ambiente.
2. Substituir a função de frete da etapa 4. O checkout apresenta valor e prazo antes da confirmação, somando `lead_days` na peça sob demanda.
3. UF sem faixa cadastrada responde `entrega_indisponivel` e não conclui o pedido.
4. O painel edita as faixas e registra rastreio quando o status for `enviado`.
5. Enviar e-mail transacional em três momentos: pedido recebido, pagamento confirmado e pedido enviado.

Fora da etapa: cotação automática de transportadora.

Critério de aceite: dois UFs produzem fretes diferentes, um UF sem faixa é recusado e os três e-mails saem em homologação.

## 8. Etapa 8 — Confiança

Estado: não iniciada.

Objetivo: o fluxo completo ter prova automática e um ambiente de homologação fiel.

Passos:

1. Implementar a cobertura de teste listada em `api.md`.
2. Executar um teste de ponta a ponta em homologação: peça, sacola, endereço, frete, pagamento de teste e confirmação.
3. Revisar celular e desktop nas telas de checkout, pedido e painel.
4. Revisar acessibilidade nas telas novas: teclado, rótulo, erro associado ao campo e contraste.
5. Configurar backup diário do PostgreSQL e executar um ensaio de restauração.
6. Garantir logs sem e-mail completo, sem token e sem dado de pagamento.

Critério de aceite: o ensaio de compra em homologação passa e a restauração de um backup foi executada uma vez.

## 9. Etapa 9 — Publicação

Estado: não iniciada.

Objetivo: a loja que cobra ser a de produção, com monitoramento.

Passos:

1. Substituir os textos provisórios de `/policies` e do aviso de cookies pelos definitivos.
2. Configurar domínio, DNS e HTTPS.
3. Declarar as variáveis de produção: banco, storage, provedor de pagamento, e-mail, origem CORS e credenciais de identidade.
4. Montar pipeline de build do Next e de migração da API, com a migração antes do processo novo atender tráfego.
5. Monitorar saúde da API, falha de webhook e disco do banco.
6. Executar um pagamento real de valor baixo e estorná-lo.

Critério de aceite: um cliente encontra uma peça, paga, e a conta administrativa acompanha o pedido em produção sem editar código.

## 10. Dependências

```
1 frontend preparado   concluída
2 fundação da API      paralela à 1
3 catálogo             depende de 2
4 pedido e estoque     depende de 3
5 painel               depende de 4
6 pagamento            depende de 4
7 frete e avisos       depende de 4
8 confiança            acumula desde a 4
9 publicação           depende de 6, 7 e 8
```

## 11. Fora deste ciclo

Aplicativo nativo, compra sem conta, senha própria, cupom, kit, cashback, campanha, carrinho sincronizado entre aparelhos, avaliação de produto, subcategoria, submarca, cotação automática de transportadora, segundo provedor de pagamento e CMS para as faixas editoriais da home.

## 12. Definição de loja operando

- O catálogo público sai do banco e é editável no painel.
- O pedido guarda os valores do instante da compra e o navegador não os define.
- Estoque por variante baixa na aprovação e volta na expiração.
- A compra exige conta de provedor externo e o pedido pertence a essa conta.
- Pix, boleto e cartão passam pelo provedor, com webhook idempotente.
- Peça por unidade baixa saldo; peça sob demanda não baixa e informa prazo.
- O frete depende da faixa cadastrada.
- E-mail avisa recebimento, pagamento e envio.
- As páginas de política apresentam texto definitivo.
- Homologação e produção estão separadas, com backup ensaiado.
- Celular e desktop concluem a compra.

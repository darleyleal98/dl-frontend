# Segurança do frontend web — Darley Leal

Documento de referência do site Next.js. Descreve o que o repositório faz hoje, o que foi medido e o que continua em aberto.

| Campo | Valor |
|---|---|
| Auditoria | 10 de dezembro de 2026 |
| Escopo | Repositório do frontend. API, banco, aplicativo e consoles externos ficam de fora |
| Evidência | Leitura do código, `npx tsc --noEmit` e `npm test` nesta data |
| Fora desta evidência | Domínio de produção, login Google no navegador, papéis reais, upload de arquivo e retorno de pagamento |

Este arquivo é a fonte versionada. Não entra na geração de PDF de `docs/build_docs.py`, que cobre só arquitetura, modelo de dados, API e execução. Ao mudar um controle, atualize a tabela do controle, o status e a data desta capa.

## Sumário

1. [Introdução e objetivos](#1-introdução-e-objetivos-de-segurança)
2. [Escopo](#2-escopo-da-aplicação)
3. [Arquitetura de segurança](#3-arquitetura-de-segurança-do-frontend)
4. [Autenticação e sessões](#4-autenticação-e-gerenciamento-de-sessões)
5. [Credenciais](#5-armazenamento-e-proteção-de-credenciais)
6. [Comunicação com a API](#6-comunicação-segura-com-apis)
7. [Rotas e permissões](#7-proteção-de-rotas-e-permissões)
8. [XSS, CSRF e clickjacking](#8-proteção-contra-xss-csrf-clickjacking-e-outras-ameaças)
9. [CSP e cabeçalhos](#9-csp-e-headers-http)
10. [Dados pessoais](#10-proteção-de-dados-pessoais)
11. [Checkout e pagamentos](#11-segurança-do-checkout-e-pagamentos)
12. [Uploads](#12-segurança-de-uploads-e-arquivos)
13. [Variáveis de ambiente](#13-gestão-de-variáveis-de-ambiente-e-configurações)
14. [Erros e logs](#14-tratamento-de-erros-e-logs)
15. [Dependências](#15-gestão-de-dependências-e-atualizações)
16. [Testes](#16-estratégia-de-testes-de-segurança)
17. [Riscos residuais](#17-vulnerabilidades-conhecidas-e-riscos-residuais)
18. [Manutenção](#18-procedimentos-de-manutenção-e-atualização)
19. [Checklist de publicação](#19-checklist-de-segurança-para-publicação)

Status usados nas tabelas: **implementado**, **parcialmente implementado**, **pendente**, **não aplicável**.

Um controle só está **implementado** quando o código o executa e a evidência citada existe. Visibilidade de tela não conta como autorização.

---

## 1. Introdução e objetivos de segurança

O site é a vitrine e a conta da marca. A API FastAPI é quem autentica, autoriza e, no desenho alvo, confirma pagamento. O navegador guarda a sessão que a API devolve e esconde o que a pessoa não deve operar.

Objetivos deste frontend:

- Manter os dois logins atuais: e-mail e senha, e Google via Firebase.
- Enviar o token só no cabeçalho `Authorization`, em canal `https` em produção.
- Impedir que texto e link vindos da home executem script ou abram destino arbitrário.
- Impedir que o retorno depois do login saia do site.
- Não transmitir número, validade ou código de cartão.
- Não mostrar stack, URL interna, token ou código HTTP na tela.
- Tratar o painel como atalho visual. A API continua a autoridade de `admin` e `superadmin`.

Recomendação futura, ainda sem código: sessão em cookie `HttpOnly` emitido pela API. Um Route Handler no Next.js que guardasse o JWT e repassasse todas as rotas seria outro login e um proxy aberto. Isso não foi feito.

## 2. Escopo da aplicação

Stack lida no repositório: Next.js 15, App Router, React 19, TypeScript, Firebase Authentication no cliente, Firebase Storage citado na configuração web, publicação na Vercel. O espelho do GitHub Pages usa exportação estática.

Endereços públicos, sem segredo:

- Site: `https://dl-frontend-xi.vercel.app`
- API: `https://dl-backend-je3n.onrender.com/api/v1`
- Espelho estático: `https://darleyleal98.github.io/dl-frontend/`, com `NEXT_PUBLIC_BASE_PATH=/dl-frontend`

Fora do escopo: FastAPI, PostgreSQL, aplicativo, regras do Firebase Console, variáveis gravadas no painel da Vercel e qualquer credencial de conta de serviço.

Rotas em `app/`:

| Rota | Sessão no cliente |
|---|---|
| `/`, `/house`, `/category/[slug]`, `/product/[slug]`, `/search` | Pública |
| `/cart` | Pública. Continuar para o checkout pede sessão |
| `/account` | Pública. O formulário abre com `next` ou com `token` de redefinição |
| `/preferences`, `/preferences/appearance`, `/preferences/language` | Públicas. Os dados da conta dependem de `dl-conta` |
| `/about`, `/curation`, `/contact`, `/policies` | Públicas |
| `/favorites` | `AuthGate` exige sessão |
| `/checkout` | `AuthGate` exige sessão |
| `/admin` | `AuthGate` exige sessão. `AdminView` ainda exige papel `admin` ou `superadmin` |

Não há `middleware.ts`. A barreira de rota roda no navegador, depois do HTML.

## 3. Arquitetura de segurança do frontend

Quatro camadas existem no código. A última, a API, não é implementada neste repositório e não foi auditada aqui.

```mermaid
flowchart TD
  pagina[Página Next.js]
  headers[Cabeçalhos HTTP quando não há exportação estática]
  gate[AuthGate e AdminView]
  cliente[apiFetch e validação de formulário]
  api[API FastAPI]
  pagina --> headers
  pagina --> gate
  gate --> cliente
  cliente --> api
```

| Camada | O que faz | Limite |
|---|---|---|
| Cabeçalhos em `next.config.ts` | CSP, HSTS, nosniff, frame, referrer, permissões | Só quando `NEXT_PUBLIC_BASE_PATH` está vazio. A exportação estática não os envia |
| Cliente | Caminho de retorno, texto, link, tamanho de campo, tipo de arquivo | Quem controla o JavaScript da página lê `localStorage` |
| `apiFetch` | Base `https` em produção, caminho relativo, Bearer, um refresh | Não é autorização |
| API | Login, papel, estoque, pagamento | Fora deste documento |

```mermaid
flowchart LR
  browser[Navegador]
  firebase[Firebase Auth]
  api[API /api/v1]
  viacep[ViaCEP]
  browser -->|id token no popup Google| firebase
  browser -->|POST /auth/firebase e demais JSON| api
  browser -->|CEP de 8 dígitos| viacep
```

O Firebase recebe o popup do Google. A loja só segue com a sessão que `POST /auth/firebase` devolve. O ViaCEP é consulta de endereço, sem token da loja.

## 4. Autenticação e gerenciamento de sessões

### Login com e-mail e senha

| Campo | Conteúdo |
|---|---|
| Nome | Login local |
| Objetivo | Abrir sessão com a conta da loja |
| Ameaça | Senha fraca, conta inexistente, mensagem que revele o estado da conta |
| Como funciona | `saveAccount` exige e-mail no formato simples e senha de 6 a 20 caracteres. `login` chama `POST /auth/login` com `auth: false`. A resposta passa por `persistAuth` |
| Onde | `features/account/actions.ts`, `features/account/api.ts`, `features/account/components/AccountView.tsx` |
| Teste | Não há teste de ponta a ponta deste fluxo |
| Resultado | Não medido no navegador |
| Status | Implementado no código. Teste de sessão real pendente |

Login recusado por `401`, `unauthorized` ou `invalid_credentials` vira "E-mail ou senha incorretos." Conta ausente nesse enquadramento usa a mensagem de criar conta. A senha não é gravada em `dl-conta`.

Criar conta valida antes de enviar, com `validateRegistration` em `features/account/validate.ts`: e-mail no formato `nome@dominio.tld` com até 120 caracteres, senha de 6 a 20 caracteres e Confirmar senha igual à senha. Cada erro aparece sob o campo, com `aria-invalid` e `aria-describedby`, e o envio fica bloqueado. `saveAccount` repete a regra com o campo `confirmar` e não chama `/auth/register` quando ela falha.

### Login com Google

| Campo | Conteúdo |
|---|---|
| Nome | Login Google |
| Objetivo | Trocar o token do Firebase pela sessão da API |
| Ameaça | Sessão Google aberta sem conta na loja; domínio de auth não autorizado |
| Como funciona | `signInWithPopup`, `getIdToken()`, `POST /auth/firebase` com o corpo `{ id_token }`, sem nome, e-mail nem senha. A tela usa o `user` da resposta, não o perfil do Firebase. Sucesso grava `provider: "google"`. Falha chama `signOut` |
| Onde | `features/account/google.ts`, `features/account/errors.ts`, `shared/firebase/client.ts` |
| Teste | `tests/session.test.ts` confere o corpo `{ id_token }` sem Bearer e o mapa de erros. Popup real não executado |
| Resultado | Teste de unidade passa |
| Status | Implementado no código. Verificação no navegador pendente |

| Status da API | Tela |
|---|---|
| 401 | "Sua entrada expirou. Entre de novo." Com mensagem de conta bloqueada ou encerrada, mostra a mensagem da API |
| 403 | Mensagem da API |
| 409 | Mensagem da API e o botão Entrar com e-mail |
| 429 | Pede para aguardar |
| 503 ou `firebase_unconfigured` | Pede para tentar mais tarde |

Requisitos externos ao código: a origem da Vercel em `CORS_ORIGINS` da API, o mesmo projeto Firebase (`darleyleal`) no site e na API, e o domínio da Vercel em Authentication → Settings → Authorized domains.

A persistência do Auth é `browserLocalPersistence`, chamada ao obter o Auth. A configuração web é pública do SDK. Variáveis `NEXT_PUBLIC_FIREBASE_*` substituem o fallback do projeto `darleyleal` quando existem no build. O valor da chave não entra neste documento.

### Sessão e renovação

```mermaid
sequenceDiagram
  participant Tela
  participant Mem as Memória
  participant Store as localStorage
  participant API
  Tela->>API: POST /auth/login ou /auth/firebase
  API-->>Tela: access_token, refresh_token e user
  Tela->>Mem: access_token
  Tela->>Store: dl-tokens (refresh_token) e dl-conta (user)
  Note over Tela: Nova visita: AuthGate chama restoreSession
  Tela->>API: POST /auth/refresh
  API-->>Tela: par novo e user
  Tela->>API: chamada com Bearer
  API-->>Tela: 401
  Tela->>API: POST /auth/refresh, uma vez para todas as chamadas
  alt refresh aceito
    Tela->>Mem: access_token novo
    Tela->>Store: refresh_token novo
    Tela->>API: repete a chamada uma vez
  else refresh recusado
    Tela->>Store: clearSession
    Tela->>Tela: rota fechada abre o login
  end
  Tela->>API: POST /auth/logout com Bearer e refresh_token
  Tela->>Store: Sair do site remove as duas chaves e encerra o Firebase Auth
```

| Campo | Conteúdo |
|---|---|
| Nome | Refresh em voo único |
| Objetivo | Evitar duas trocas do mesmo refresh token |
| Ameaça | Reuso de refresh token que revoga as sessões no servidor |
| Como funciona | `refreshTask` segura a renovação em curso, e as chamadas com 401 esperam a mesma. `navigator.locks` (`dl-refresh`) serializa entre abas, e cada renovação relê o refresh token mais novo de `dl-tokens`. 401 em `apiFetch` ou `apiUpload` renova e repete a chamada uma vez. O par novo substitui o antigo |
| Onde | `shared/api/client.ts` |
| Teste | `tests/session.test.ts`: três chamadas com 401 geram um refresh; a repetição acontece uma vez |
| Resultado | Teste de unidade passa |
| Status | Implementado |

| Campo | Conteúdo |
|---|---|
| Nome | Refresh recusado e sessão na abertura |
| Objetivo | Recuperar a sessão sem pedir login e encerrar a que a API recusou |
| Ameaça | Sessão vencida que parece ativa; logout por queda de rede |
| Como funciona | `AuthGate` chama `restoreSession` quando há refresh token e conta. Resposta 400, 401, 403, 404 ou 422 no refresh chama `clearSession`, e a rota fechada abre `/account?next=`. Falha de rede, 429 e 5xx devolvem `null` e mantêm `dl-tokens` |
| Onde | `shared/api/client.ts`, `features/account/components/AuthGate.tsx` |
| Teste | `tests/session.test.ts`: abertura com refresh, recusa apaga os tokens, 503 e rede mantêm a sessão |
| Resultado | Teste de unidade passa |
| Status | Implementado |

`hasSession` exige o refresh token em `dl-tokens` e e-mail ou `provider` em `dl-conta`. `needsSession` cobre `/favorites`, `/checkout` e `/admin`. `logoutRemote` envia `{ refresh_token }` no corpo com o Bearer no cabeçalho.

## 5. Armazenamento e proteção de credenciais

| Chave | Conteúdo | Segredo |
|---|---|---|
| `dl-tokens` | `refresh_token` e `started_at`. A sessão vence 24 h depois de `started_at`, e o refresh mantém o valor. Leitura antiga com `access_token` ou sem `started_at` é regravada; o marcador `firebase` é descartado | Sim. Legível por qualquer script da origem |
| `dl-conta` | id, papel, e-mail, nome, provider. Sem senha | Dado pessoal |
| `dl-cart` | id de produto, id de variante, quantidade | Não |
| `dl-favorites` | ids de produto | Não |
| `dl-mensagens` | até 20 mensagens de contato neste navegador | Dado pessoal, só local |
| `dl-cookies` | escolha do aviso | Não |
| `dl-theme`, `dl-language`, `dl-layout` | preferência de interface | Não |
| `dl-catalog` (`sessionStorage`) | Cópia do catálogo da API (peças, variantes, preços, imagens) com o id da conta e a hora. Vale 10 min. Apagada ao sair e ao fechar a aba. Teste: `tests/remote-catalog.test.ts` | Não. Preço e estoque são conferidos de novo na API ao fechar o pedido |
| `dl-checkout-draft` (`sessionStorage`) | Comprador, CPF, endereço, entrega, forma de pagamento e etapa, cifrados com AES-GCM 256 e IV aleatório. Chave não exportável no IndexedDB `dl-vault`; id da conta como dado autenticado; validade de 24 h. Sem cartão. Apagado ao sair, ao concluir o pedido e ao fechar a aba. Teste: `tests/draft.test.ts` | Dado pessoal. Um script na origem pode usar a chave, mas não exportá-la |

Não há `sessionStorage` para a sessão. Não há cookie de sessão no site. Busca no código não encontrou `console.log`, `console.debug`, `console.info` nem `console.warn`.

| Campo | Conteúdo |
|---|---|
| Nome | Access token em memória, refresh token em `localStorage` |
| Objetivo | Manter o login entre visitas sem gravar o access token |
| Ameaça | Roubo de token por XSS |
| Como funciona | `writeTokens` guarda o access token numa variável do módulo e grava só `{ refresh_token, started_at }` em `dl-tokens`. Depois de 24 h, a leitura chama `clearSession`. `apiFetch` coloca `Authorization: Bearer` quando `auth` não é `false` |
| Onde | `shared/api/storage.ts`, `shared/api/client.ts` |
| Teste | `tests/session.test.ts` e `tests/account.test.ts` conferem que `dl-tokens` não contém o access token nem a senha |
| Resultado | Teste de unidade passa. Nenhum `console.*` no TypeScript do site |
| Status | Parcialmente implementado. O refresh token continua acessível ao JavaScript da origem |

Cookie `HttpOnly`, `Secure` e `SameSite` estão **não aplicáveis** no código atual: a API devolve o par de tokens no JSON, e o site não cria cookie de autenticação.

O token de redefinição chega em `?token=` e vai para o campo oculto `reset_token`, cortado em 200 caracteres. Isso é o contrato atual da tela. É um risco residual, não um controle.

## 6. Comunicação segura com APIs

`apiFetch` e `apiUpload` montam a URL com `resolveApiBase` e `safeApiPath`.

| Regra | Efeito |
|---|---|
| Base ausente ou inválida | Cai em `https://dl-backend-je3n.onrender.com/api/v1` |
| Produção (`NODE_ENV=production`) | Só `https`. `http://localhost` também cai na base oficial |
| Desenvolvimento | `http` só em `localhost` ou `127.0.0.1` |
| Usuário, senha, query ou hash na base | Recusado. Volta a base oficial |
| Caminho | Precisa começar com `/` e não com `//`. Barra invertida, espaço, nulo, `://` e `@` são recusados |
| Upload | Não define `Content-Type`. O navegador monta o `multipart` |

| Campo | Conteúdo |
|---|---|
| Nome | Destino permitido da API |
| Objetivo | Impedir que um caminho absoluto troque o host |
| Ameaça | SSRF de navegador e vazamento do Bearer para outro host |
| Como funciona | Funções acima |
| Onde | `shared/security.ts`, `shared/api/client.ts` |
| Teste | `npm test`, casos "produção só aceita base https" e "caminho da API permanece relativo" |
| Resultado | 10 de dezembro de 2026: os dois casos passaram |
| Status | Implementado |

O CEP usa `https://viacep.com.br/ws/{postalCode}/json/` depois de reduzir o CEP a dígitos e exigir 8. Não envia token. Cotação e pagamento, se um dia tiverem URL, só seguem se `safeHttps` aceitar a URL.

Não há criptografia manual do JSON. O TLS da base `https` é a proteção de trânsito.

Não há cancelamento por `AbortController`. Chamadas concorrentes de negócio ficam a cargo de cada tela. O único controle de concorrência implementado é o refresh único.

## 7. Proteção de rotas e permissões

Papéis lidos no cliente: `customer` da API vira `cliente` em `accountFromUser`. `isAdminRole` aceita `admin` e `superadmin`. Não há tela, rota ou botão só de `superadmin`.

| Campo | Conteúdo |
|---|---|
| Nome | `AuthGate` |
| Objetivo | Esconder Favoritos, checkout e painel de quem não tem sessão local |
| Ameaça | Acesso casual por URL |
| Como funciona | Sem `hasSession`, `router.replace` para `/account?next=` com o caminho interno já filtrado. Com sessão, a página abre e `restoreSession` renova o access token; o `user` do refresh atualiza papel, e-mail e nome |
| Onde | `features/account/components/AuthGate.tsx`, `features/account/session.ts` |
| Teste | Não há teste de rota |
| Resultado | Não medido no navegador |
| Status | Parcialmente implementado. É barreira de interface. O HTML da rota ainda é entregue antes do efeito |

| Campo | Conteúdo |
|---|---|
| Nome | Painel administrativo |
| Objetivo | Abrir o editor da home só para `admin` e `superadmin` |
| Ameaça | Cliente abrindo `/admin` |
| Como funciona | Sem sessão, vai para `/account`. `GET /me` sem esses papéis vai para `/account`. `401` e `403` também. Outra falha de rede, com papel local já administrativo, ainda abre o quadro |
| Onde | `features/admin/components/AdminView.tsx`, `features/admin/access.ts` |
| Teste | Não há teste de papel |
| Resultado | Não medido com usuário real |
| Status | Parcialmente implementado. A mutação continua dependendo da API |

O link Administração no menu e em Preferências usa o mesmo `isAdminRole` sobre `dl-conta`.

| Campo | Conteúdo |
|---|---|
| Nome | Retorno após o login |
| Objetivo | Impedir open redirect |
| Ameaça | `next` apontando para outro site |
| Como funciona | `safeReturnPath` aceita caminho interno de até 300 caracteres, depois de `decodeURIComponent`. Recusa `//`, `/\\`, `://`, `@`, espaço e nulo. `/account` volta para `/` |
| Onde | `shared/security.ts`, `features/account/session.ts` |
| Teste | Caso "retorno depois do login não sai do site" |
| Resultado | Passou, inclusive `/%2F%2Fevil.example` e `https://evil.example` |
| Status | Implementado |

Identificador de pedido não autoriza nada no cliente: o pedido montado em `registerOrder` não é uma sessão e não é consultado por id na URL.

## 8. Proteção contra XSS, CSRF, clickjacking e outras ameaças

Busca por `dangerouslySetInnerHTML`, `innerHTML` e `eval(` no TypeScript e no JavaScript do site: nenhuma ocorrência.

| Campo | Conteúdo |
|---|---|
| Nome | Texto plano da home |
| Objetivo | Não interpretar HTML vindo da API |
| Ameaça | XSS armazenado em título, texto ou alt |
| Como funciona | `plainText` remove sequências `<...>` e corta espaços. Cada bloco é um componente do `component_type` |
| Onde | `features/admin/home.ts`, `features/home/components/HomeBlocks.tsx` |
| Teste | Não há teste de HTML malicioso renderizado |
| Resultado | A função existe e a home a usa. A remoção por expressão regular não é um sanitizador HTML completo |
| Status | Parcialmente implementado |

| Campo | Conteúdo |
|---|---|
| Nome | Link seguro |
| Objetivo | Recusar `javascript:` e `http:` |
| Ameaça | Open redirect e XSS por URL |
| Como funciona | `safeLink` aceita caminho relativo interno ou URL `https` sem usuário e senha. A home usa isso. O retorno de pagamento usa `safeHttps` |
| Onde | `shared/security.ts`, `HomeBlocks.tsx`, `features/checkout/services.ts` |
| Teste | Caso "link externo só segue em https", com `javascript:alert(1)` e `http://example.com` |
| Resultado | Ambos voltaram string vazia. A URL `https` de exemplo foi preservada |
| Status | Implementado para esses pontos. Outros `href` do catálogo estático não passam por essa função |

| Campo | Conteúdo |
|---|---|
| Nome | CSRF de cookie |
| Objetivo | Impedir ação cross-site autenticada |
| Ameaça | Site terceiro disparando pedido com cookie de sessão |
| Como funciona | Não há cookie de sessão. O Bearer sai só do código do próprio site |
| Onde | `shared/api/client.ts` |
| Teste | Não há teste cross-site |
| Resultado | Não aplicável ao mecanismo atual |
| Status | Não aplicável enquanto a sessão não for cookie. Se a API passar a usar cookie, esta linha muda |

| Campo | Conteúdo |
|---|---|
| Nome | Clickjacking |
| Objetivo | Impedir que outra origem empilhe o site num frame |
| Ameaça | Clique induzido |
| Como funciona | `frame-ancestors 'none'` e `X-Frame-Options: DENY` |
| Onde | `shared/security.ts`, ativo em `next.config.ts` sem exportação estática |
| Teste | Caso "cabeçalhos cobrem o frame e a API" confere a string. A resposta HTTP de produção não foi coletada nesta escrita |
| Resultado | A função devolve as duas diretivas. O espelho estático não as envia |
| Status | Parcialmente implementado |

`form-action 'self'` limita o destino do formulário HTML na CSP do servidor Next.js. O mesmo limite de exportação estática se aplica.

## 9. CSP e headers HTTP

`securityHeaders` devolve seis cabeçalhos. `next.config.ts` os publica em `/:path*` somente quando `NEXT_PUBLIC_BASE_PATH` está vazio. Com o prefixo do GitHub Pages, a config usa `output: "export"` e não registra `headers()`.

| Cabeçalho | Valor |
|---|---|
| `Content-Security-Policy` | Ver diretivas abaixo |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=()`, `microphone=()`, `geolocation=()`, `usb=()`, `interest-cohort=()` |

`payment` não está desligado na Permissions-Policy, para não antecipar bloqueio de um provedor que ainda não existe.

Diretivas da CSP, montadas por `contentSecurityPolicy`:

| Diretiva | Valor em uso |
|---|---|
| `default-src` | `'self'` |
| `base-uri` | `'self'` |
| `object-src` | `'none'` |
| `frame-ancestors` | `'none'` |
| `form-action` | `'self'` |
| `script-src` | `'self'`, `'unsafe-inline'`, `https://apis.google.com`, `https://www.gstatic.com`, `https://www.google.com`, `https://accounts.google.com`, `https://*.firebaseapp.com` |
| `style-src` | `'self'`, `'unsafe-inline'` |
| `font-src` | `'self'` |
| `img-src` | `'self'`, `data:`, `blob:`, `https:` |
| `connect-src` | `'self'`, origem da API, `https://viacep.com.br`, Identity Toolkit, Secure Token, `googleapis`, `firebase.googleapis.com`, `firebaseinstallations.googleapis.com`, `accounts.google.com`, `*.firebaseapp.com` |
| `frame-src` | `accounts.google.com`, `*.google.com`, `*.firebaseapp.com` |
| Extra | `upgrade-insecure-requests` |

Em produção, `'unsafe-eval'` não entra. No `next dev`, `script-src` inclui `'unsafe-eval'` e `connect-src` aceita `ws:` e o host local, senão o Next.js não hidrata e a barra deixa de receber clique. `'unsafe-inline'` entra em script e estilo porque `app/layout.tsx` injeta o script `dl-theme` antes da hidratação e o Next.js injeta script de arranque. Não há nonce. Nonce por resposta exigiria middleware, e a exportação estática não executa middleware.

`img-src https:` é amplo de propósito: `public_url` das imagens da home pode estar em outro host `https`.

| Campo | Conteúdo |
|---|---|
| Nome | Cabeçalhos de segurança |
| Objetivo | CSP, transporte, MIME, frame, referrer e sensores |
| Ameaça | XSS, clickjacking, MIME sniffing, vazamento de referrer |
| Como funciona | Função pura consumida pelo `headers()` do Next |
| Onde | `shared/security.ts`, `next.config.ts` |
| Teste | Caso de cabeçalhos em `npm test`. `npx tsc --noEmit` também passou nesta data |
| Resultado | 7 testes passaram, 0 falharam. O caso confere `frame-ancestors`, ViaCEP, origem da API, Google, ausência de `unsafe-eval`, `nosniff`, `DENY`, HSTS e referrer |
| Status | Implementado no servidor Next.js sem `NEXT_PUBLIC_BASE_PATH`. Pendente no espelho estático e não medido no domínio da Vercel nesta escrita |

Não há modo `Content-Security-Policy-Report-Only` no código. A política já é de bloqueio onde o cabeçalho existe.

## 10. Proteção de dados pessoais

| Formulário | Limites no código | Envio repetido |
|---|---|---|
| Conta: e-mail, nome, senha, token de reset | E-mail 120, nome 80, token 200, senha 6 a 20. E-mail em minúsculas | Botão `disabled` enquanto `pending` |
| Contato | Nome 80, e-mail 120, mensagem 2000 e mínimo 4 | Botão `disabled` enquanto `pending`. O registro fica em `dl-mensagens`, sem API |
| Checkout: comprador | Nome até 120 e duas palavras, e-mail até 120, telefone 10 ou 11 dígitos | Validação em `validateBuyer` |
| Checkout: endereço | CEP 8 dígitos, rua 120, número 20, bairro e cidade 80, UF da lista | Validação em `validateAddress` |

A mensagem de conta passa por `friendlyAccountError`. Texto com `api`, `localhost`, `http`, `firebase`, `token`, `stack` ou porta não é mostrado. "Sem conexão" só sai se `navigator.onLine === false`.

O contato guarda nome, e-mail e mensagem neste navegador. Não há política de retenção além do teto de 20 itens na tela.

Recomendação, sem implementação: não guardar mensagem de contato em `localStorage` quando a API de contato existir.

## 11. Segurança do checkout e pagamentos

O checkout é demonstrativo. `serviceRoutes.payment` e `serviceRoutes.shipping` estão vazios. Não há provedor, chave de gateway nem webhook neste repositório.

```mermaid
flowchart TD
  campos[Estado da etapa: comprador, endereço, entrega, cartão]
  pedido[registerOrder]
  catalogo[Catálogo local por id]
  pagamento[submitPayment]
  campos --> pedido
  catalogo --> pedido
  pedido -->|record sem cartão| tela[Resumo na tela]
  campos --> pagamento
  pagamento -->|URL vazia ou sem https| nulo[null]
  pagamento -->|URL https| corpo["POST só com method"]
```

| Campo | Conteúdo |
|---|---|
| Nome | Pedido sem dado de cartão |
| Objetivo | Não persistir PAN, validade ou CVV |
| Ameaça | Vazamento financeiro |
| Como funciona | `registerOrder` relê preço e estoque no catálogo local, ignora total vindo de fora e devolve linhas, subtotal, frete e total. O objeto `record` não tem cartão. O estado do cartão fica no componente da etapa |
| Onde | `features/checkout/actions.ts`, `features/checkout/models.ts`, `features/checkout/components/CheckoutFields.tsx` |
| Teste | `tests/checkout.test.ts` e `tests/app-flow.test.ts` conferem o `record`. O caso de `paymentBody` continua em `tests/security.test.mjs` |
| Resultado | O pedido de duas unidades de Amber Wood soma o preço do catálogo e o frete ilustrativo. O JSON do `record` não contém o número do cartão. `paymentBody("card")` é `{ method: "card" }` |
| Status | Parcialmente implementado. O corpo HTTP não leva o cartão. A tela ainda pede número e código, e esses valores ficam na memória do componente |

| Campo | Conteúdo |
|---|---|
| Nome | Pagamento não confirmado pelo frontend |
| Objetivo | Não tratar a tela como aprovação financeira |
| Ameaça | Total ou status forjado no cliente |
| Como funciona | Com `payment` vazio, `safeHttps` devolve vazio e `submitPayment` retorna `null`. Com URL `https`, o POST leva só `method` (`card`, `pix` ou `boleto`). A URL devolvida só permanece se for `https` |
| Onde | `features/checkout/services.ts`, `shared/security.ts` |
| Teste | Caso de `paymentBody` passou. Não houve chamada a um provedor |
| Resultado | Não existe confirmação financeira no site |
| Status | Implementado para o estado atual, em que a rota está vazia. Integração com provedor está pendente e não deve nascer neste arquivo sem contrato da API |

O frete ilustrativo local entra quando `shipping` está vazio. Preço de vitrine e frete ilustrativo não são cobrança.

### Cobrança pela API

Com `NEXT_PUBLIC_PAYMENT_METHODS=pix,credit_card`, a conclusão passa por `features/payments/`. A variável só lista formas; não contém credencial. Nenhum código do site chama o provedor de pagamento.

```mermaid
sequenceDiagram
  participant Tela as Checkout
  participant API
  participant Status as /checkout/payment
  Tela->>API: DELETE /cart, POST /cart/items
  Tela->>API: POST /orders com Idempotency-Key, sem valores
  API-->>Tela: order e payment
  Tela->>Tela: parseCreatedOrder, dl-payment só com ids
  Tela->>Status: order e txn na URL
  Status->>API: GET /me/orders/{id} e GET /payments/{id}
  loop até paid, refused, cancelled ou refunded, no máximo 30 min
    Status->>API: GET /payments/{id}
  end
```

| Campo | Conteúdo |
|---|---|
| Nome | Cobrança Pix e cartão pela API |
| Objetivo | Cobrar sem que o navegador decida valor ou aprovação e sem que o cartão passe pelo site |
| Ameaça | Total editado na tela, cobrança duplicada, aprovação forjada pela URL ou pela volta do checkout, pedido de outro cliente, imagem ou link injetado na resposta |
| Como funciona | O corpo de `POST /orders` leva comprador com `cpf` só em números, endereço, `shipping_method_id` e `payment_method`, sem valor, status nem parcelas. `Idempotency-Key` se repete enquanto o conteúdo não muda, e `placing` impede segundo envio durante a requisição. A resposta passa por `parseCreatedOrder`. A tela de status exige UUID em `order` e `txn`, exige `payment.order_id` igual ao pedido e mostra `total_cents` da API. Confirmado só com `status: "paid"` lido em `GET /payments/{id}`. 403 e 404 viram "Pedido não encontrado". O QR em base64 só vira `data:image/png` se for base64 puro com até 700 000 caracteres. `pix_qr_url` e `checkout_url` só são usadas em `https`, e o link do cartão abre com `noopener noreferrer`. O cartão é digitado só na página de pagamento. O CPF fica no estado do checkout e não vai para o `localStorage` |
| Onde | `features/payments/`, `features/checkout/components/CheckoutView.tsx`, `app/checkout/payment/page.tsx` |
| Teste | `tests/payments.test.ts` e `tests/asaas.test.ts`: corpo sem valores, CPF válido e só em números, mesma chave ao repetir, resposta inválida, pedido de outro usuário, URL forjada, QR fora de `https`, base64 malformado, `checkout_url` sem `https`, códigos de erro sem texto do provedor, `dl-payment` só com ids e varredura de credencial do provedor em `app`, `features`, `shared` e `.env.example` |
| Resultado | Teste de unidade passa. Fluxo no navegador e contra a API não executado |
| Status | Implementado no código. Depende de provedor real na API e de catálogo alinhado (ver `docs/api.md`, seção 7.1) |

Com a cobrança ligada, a etapa de pagamento não mostra campos de cartão.

No painel, o estorno aparece só para `superadmin` (`isSuperadminRole`), e a API confere o papel de novo. Cancelar e estornar pedem confirmação. O valor do estorno é convertido em centavos no navegador e limitado pela API ao restante. Tarifa e valor líquido aparecem só no painel, lidos das rotas de admin.

## 12. Segurança de uploads e arquivos

O envio existe no editor da home.

| Campo | Conteúdo |
|---|---|
| Nome | Filtro de imagem |
| Objetivo | Recusar arquivo que não pareça JPG, PNG ou WebP, acima de 5 MB |
| Ameaça | Upload abusivo no navegador |
| Como funciona | `imageFileIssue` exige MIME `image/jpeg`, `image/png` ou `image/webp` e extensão `jpg`, `jpeg`, `png` ou `webp`. Acima de 5 MB recusa. `uploadMedia` manda o campo `file` para `POST /admin/media/upload?folder=`, com pasta `home` se o nome não casar `[a-z0-9-]{1,32}` |
| Onde | `features/admin/api.ts`, `features/admin/components/SectionEditor.tsx` |
| Teste | `safeMediaFolder("../etc")` voltou `home` no teste de unidade. Não houve envio de arquivo grande nem de extensão trocada |
| Resultado | A pasta é coberta. Tamanho e MIME não têm teste automatizado |
| Status | Parcialmente implementado. O arquivo pode mentir MIME e extensão. Quem recebe o arquivo é a autoridade |

A resposta usada na tela é `public_url`, desenhada como imagem, não como HTML.

## 13. Gestão de variáveis de ambiente e configurações

`.env.example` documenta nomes, sem segredo de conta de serviço.

| Variável | Uso | No bundle |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Base da API. Em produção o código exige `https` | Sim |
| `NEXT_PUBLIC_BASE_PATH` | Prefixo e exportação estática. Desliga os cabeçalhos | Sim |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Chave pública do SDK Web | Sim, se definida. Senão vale o fallback do código |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Domínio do Auth | Idem |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Projeto | Idem |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Bucket público do cliente | Idem |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Remetente do SDK | Idem |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | App Web | Idem |

Toda variável `NEXT_PUBLIC_*` entra no JavaScript publicado. Credencial de Admin SDK, senha de banco e segredo de gateway não têm lugar neste repositório.

O fallback do Firebase está em `shared/firebase/client.ts`. É configuração pública de aplicativo web, não chave administrativa. Este documento não copia o valor.

Não foi conferido o painel da Vercel nem o console Firebase. Domínio autorizado do Google e o provedor Google ligado são configuração externa.

## 14. Tratamento de erros e logs

| Peça | Papel |
|---|---|
| `DlDialog` | Diálogo da interface. Não formata erro técnico |
| `friendlyAccountError` | Mensagem curta de conta. Esconde texto técnico. "Sem conexão" só offline |
| `friendlyAdminError` | 403 vira falta de permissão. 401 pede entrada. 422 cita o rótulo do campo quando o texto não é técnico. Falha de rede offline usa `networkMessage` |
| `ApiError` | Guarda status e código para o código, não para a frase padrão da tela |

`ApiError` ainda usa a frase interna "Falha na requisição." como reserva. As duas funções amigáveis não devolvem essa frase nos ramos lidos. Uma tela que mostrasse `error.message` direto furaria a regra. Ao adicionar erro novo, passar pela função amigável.

Não há logger central. A ausência de `console.*` no fonte é a evidência de que o token não é impresso por essas chamadas. Isso não cobre o log de rede do navegador, que mostra o cabeçalho `Authorization` nas ferramentas do próprio usuário.

## 15. Gestão de dependências e atualizações

Dependências diretas em `package.json`: `next` `^15.1.6`, `react` e `react-dom` `^19.0.0`, `firebase` `^11.10.0`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`. Desenvolvimento: `typescript`, tipos, `vitest` e `@vitejs/plugin-react`. Não há biblioteca de sanitização HTML. O texto da home usa a troca de marcas em `plainText`.

Não há script `eslint`. `npm test` roda o Vitest em `tests/**/*.test.ts` e, em seguida, `tests/security.test.mjs` com `node:test`.

`npm audit` foi consultado em 10 de dezembro de 2026, sem `audit fix`: 5 altas e 1 moderada, 0 críticas. Os nomes apontados foram `@grpc/grpc-js` e a cadeia `@firebase/firestore` / `firebase`, `postcss` e `next`. O site importa Auth, não Firestore. Essas entradas não foram atualizadas: o critério é manter Next.js 15 e React 19, sem troca em massa.

Recomendação: revisar o aviso do `next` e do `postcss` numa atualização compatível com a versão 15, e tratar a cadeia do Firebase sem acrescentar produto que o site não usa.

## 16. Estratégia de testes de segurança

O que existe:

| Suite | Cobre | Resultado em 10 de dezembro de 2026 |
|---|---|---|
| `tests/security.test.mjs` | Base `https`, caminho relativo, retorno, link, corpo de pagamento, texto dos cabeçalhos, corte de texto, pasta de mídia, mensagem de rede | 7 passaram, 0 falharam |
| `tests/*.test.ts` | Catálogo, catálogo da API, busca, conta, sessão, checkout, painel, upload, contato, tradução, cobrança Pix e cartão, painel de pagamentos e o fluxo busca → login → pedido → home | 107 passaram, 0 falharam |
| `npx tsc --noEmit` | Tipos do site, inclusive os arquivos de teste | Passou |

O que não existe e não foi inventado:

| Tema | Situação |
|---|---|
| Login local e Google no navegador | Pendente. `saveAccount` e a sessão Google em memória têm teste de unidade |
| Logout e sessão expirada | Pendente no navegador. O corpo do logout, o refresh recusado e o refresh na abertura têm teste de unidade |
| Cliente em `/admin` e diferença `admin` / `superadmin` | Pendente no navegador. `isAdminRole` distingue os três papéis em teste de unidade. Não há recurso exclusivo de `superadmin` |
| HTML malicioso renderizado na home | Pendente na tela. `plainText` e `parseSection` removem marcas em teste de unidade |
| CSRF cross-site | Não aplicável ao Bearer atual |
| API fora do ar e resposta inesperada na tela | Pendente |
| Arquivo grande, extensão e MIME no componente de upload | `imageFileIssue` tem teste de unidade. O envio real ao painel continua pendente |
| Cabeçalhos no domínio da Vercel e no espelho estático | Pendente. A string é testada. A resposta de produção não foi coletada nesta escrita |
| Checkout com provedor | Pendente no navegador. A cobrança Pix pela API tem teste de unidade; a API ainda não tem provedor real |

Limitações desta análise: um leitor não executou o site publicado, não autenticou usuário real e não inspecionou o backend. CORS do navegador contra a API não foi usado como prova.

## 17. Vulnerabilidades conhecidas e riscos residuais

| Id | Risco | Status | Por que permanece |
|---|---|---|---|
| R1 | Refresh token em `localStorage` | Parcialmente mitigado por CSP, por ausência de HTML injetado e pelo access token só em memória | XSS na origem lê `dl-tokens` e abre uma sessão nova |
| R2 | `'unsafe-inline'` na CSP | Aceito no desenho atual | Script de tema e arranque do Next.js. Não há nonce |
| R3 | Espelho estático sem cabeçalhos | Pendente | `NEXT_PUBLIC_BASE_PATH` liga `output: "export"` |
| R4 | Sessão vencida aparece até o próximo refresh | Parcial | Falha de rede, 429 e 5xx no refresh mantêm `dl-tokens`. Só a recusa da API chama `clearSession` |
| R5 | `/admin` abre se `/me` falhar e o papel local já for administrativo | Parcial | A interface confia em `dl-conta` nessa falha. A API ainda recusa a escrita |
| R6 | `plainText` não é sanitizador HTML | Parcial | Cobre a home. Não cobre um futuro `innerHTML` |
| R7 | Formulário de cartão na memória da etapa | Parcial | O POST não envia o cartão. Os campos continuam na tela |
| R8 | `?token=` de redefinição | Residual | Contrato atual da tela |
| R9 | Avisos do `npm audit` | Pendente | Sem atualização em massa |
| R10 | Barreira de rota só no cliente | Parcial | Não há middleware. A autorização real é a API |
| R11 | `img-src https:` | Aceito | Imagem publicada pode estar em outro host |
| R12 | Cabeçalhos de produção não medidos nesta escrita | Pendente de verificação | O domínio da Vercel não foi consultado ao escrever este arquivo |

Não há, neste repositório, credencial de conta de serviço Firebase nem chave privada de pagamento.

## 18. Procedimentos de manutenção e atualização

### Nova variável de ambiente

1. Se o valor precisa existir no navegador, o nome começa com `NEXT_PUBLIC_`. Se não precisa, ele não entra neste site.
2. Acrescente o nome em `.env.example`, vazio ou comentado, sem valor real.
3. Leia o valor no ponto único que já configura API ou Firebase. Não espalhe `process.env` em componente de tela.
4. Recuse `http` em produção se a variável for uma URL de serviço.
5. Atualize a tabela da seção 13 e a data da capa.

### Dependência nova

1. Confirme que o Next.js 15 e o React 19 não resolvem o caso com API do navegador.
2. Leia o pacote: manutenção, licença e o que o `npm audit` passa a acusar.
3. Não rode `npm audit fix --force`.
4. Registre na seção 15 o nome e por que entrou.

### Mudança de CSP

1. Altere `contentSecurityPolicy` em `shared/security.ts`.
2. Rode `npm test`. O caso de cabeçalhos precisa continuar sem `unsafe-eval`, com `frame-ancestors 'none'` e com a origem da API, o ViaCEP e o Google.
3. Suba `npm run dev` sem `NEXT_PUBLIC_BASE_PATH` e leia os cabeçalhos de `/`.
4. Percorra a home, o login Google e uma imagem da home. Se um domínio legítimo quebrar, acrescente o host exato. Não abra `https:` em `script-src` nem `connect-src`.
5. Confirme que o espelho com `BASE_PATH` continua documentado como sem cabeçalho, até a publicação deixar de ser exportação estática.

### Autenticação e autorização

1. Sem `dl-tokens`, abra `/favorites`, `/checkout` e `/admin`. Os três devem ir para `/account`, com `next` interno.
2. Com sessão de cliente, `/admin` deve voltar para `/account` depois de `GET /me`.
3. Com `admin` ou `superadmin`, o painel abre. Não há ação extra de `superadmin` para distinguir.
4. Sair do site remove `dl-tokens` e `dl-conta` e, no Google, encerra o Auth.
5. Um `next=https://exemplo` depois do login deve cair na home, não sair do site.

A escrita de seção, upload e pedido continuam válidos só se a API responder 200 com o mesmo usuário. O teste visual não substitui isso.

### Falha de segurança

1. Preserve a mensagem da tela e o status que o código viu. Não cole o Bearer, a senha, o número do cartão nem o corpo de `dl-tokens` no relato.
2. Se a suspeita for XSS, procure `dangerouslySetInnerHTML` e href montado sem `safeLink`.
3. Se a suspeita for sessão, veja se algum caminho novo chama `clearSession` ou grava token fora de `writeTokens`.
4. Se a suspeita for vazamento de segredo, procure `NEXT_PUBLIC_` e arquivo de ambiente versionado. Chave de conta de serviço não pertence a este repositório.
5. Atualize a seção 17 com o id novo, o status e a evidência.

### Antes de publicar

Use a seção 19. Publicação na Vercel sem `NEXT_PUBLIC_BASE_PATH` é o alvo dos cabeçalhos. O workflow de Pages define o prefixo e por isso não emite esses cabeçalhos.

## 19. Checklist de segurança para publicação

Marque só o que foi observado naquele release.

- [ ] `npm test` passou.
- [ ] `npx tsc --noEmit` passou.
- [ ] `NEXT_PUBLIC_API_BASE_URL` de produção é `https` e não contém usuário nem senha.
- [ ] Nenhuma credencial de serviço, senha ou segredo de gateway entrou em arquivo versionado ou em `NEXT_PUBLIC_*`.
- [ ] O deploy que deve proteger o navegador está sem `NEXT_PUBLIC_BASE_PATH`.
- [ ] A resposta de `/` nesse deploy contém CSP, HSTS, `nosniff`, `DENY`, referrer e Permissions-Policy.
- [ ] A CSP do deploy não contém `unsafe-eval`.
- [ ] Home, login e imagem publicada carregam com essa CSP.
- [ ] Login local e, se o console Firebase estiver pronto, login Google devolvem à rota `next` interna.
- [ ] Sair do site apaga `dl-tokens` e `dl-conta`.
- [ ] Cliente não permanece em `/admin`.
- [ ] O corpo de pagamento, se a URL existir, contém só `method`.
- [ ] A tela de erro não mostra a palavra API, localhost, Firebase, stack nem token.
- [ ] "Sem conexão" só aparece com o navegador offline.
- [ ] Este documento foi atualizado se algum controle mudou.

Itens que este checklist não fecha sozinho: regra de autorização no backend, domínio autorizado do Firebase e atualização das dependências acusadas pelo `npm audit`.

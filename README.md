## Pré-requisitos

Antes de iniciar, certifique-se de ter instalado:

- [Node.js](https://nodejs.org/) (versão LTS recomendada).
- npm (gerenciador de pacotes instalado com o Node.js).
- Git (opcional, para versionamento).

## Como executar o projeto

### 1. Clone o repositório

```bash
git clone https://github.com/darleyleal98/dl.git
```

### 2. Acesse a pasta do projeto

```bash
cd dl
```

### 3. Instale as dependências

```bash
npm install
```

### 4. Inicie o servidor de desenvolvimento

```bash
npm run dev
```

### 5. Acesse a aplicação

Abra o navegador no endereço:

```text
http://localhost:3000
```

O Next.js atualizará a aplicação automaticamente durante o desenvolvimento.

## Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run dev` | Inicia o servidor de desenvolvimento. |
| `npm run build` | Gera a versão de produção. |
| `npm run start` | Inicia o servidor de produção. |
| `npm run lint` | Executa a verificação de código, se configurada. |

## Estrutura do projeto

A estrutura pode variar conforme a configuração inicial do Next.js.

```text
nome-do-projeto/
├── public/          # Arquivos estáticos
├── src/
│   ├── app/         # Rotas e páginas da aplicação
│   ├── components/  # Componentes reutilizáveis
│   ├── styles/      # Estilos globais e específicos
│   └── lib/         # Funções e configurações auxiliares
├── package.json     # Dependências e scripts
├── package-lock.json
└── next.config.ts   # Configurações do Next.js
```

## Build de produção

Para gerar a versão de produção:

```bash
npm run build
```

Após a conclusão, execute:

```bash
npm run start
```

A aplicação ficará disponível em `http://localhost:3000`.
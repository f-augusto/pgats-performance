# E-commerce Performance Lab API

API REST local para aulas de testes de performance com k6 e JMeter. A aplicação usa Node.js, Express e armazenamento exclusivamente em memória; não depende de banco de dados nem de serviços externos. Os dados iniciais são criados novamente a cada inicialização.

## Índice

**API de e-commerce**

- [Requisitos e instalação](#requisitos-e-instalação)
- [Usuário de demonstração e autenticação](#usuário-de-demonstração-e-autenticação)
- [Endpoints](#endpoints)
- [Exemplos](#exemplos)
- [Swagger / OpenAPI](#swagger--openapi)
- [Testes automatizados](#testes-automatizados)

**Testes de performance com k6**

- [Testes de performance (k6)](#testes-de-performance-k6)
  - [Como executar](#como-executar)
  - [Onde cada conceito foi aplicado](#onde-cada-conceito-foi-aplicado)
  - [Bônus: endpoints fora do SLO](#bônus-endpoints-fora-do-slo)

## Requisitos e instalação

- Node.js 18 ou superior e npm.

Na pasta do projeto:

```bash
npm install
npm start
```

O serviço inicia em `http://localhost:3000`. Para desenvolvimento com reinício automático: `npm run dev`.

## Usuário de demonstração e autenticação

Credenciais: `admin@ecommerce.local` / `123456`.

```bash
curl -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"email":"admin@ecommerce.local","password":"123456"}'
```

A resposta inclui `token` e `user`. Envie o token nas rotas protegidas usando `Authorization: Bearer <token>`. Também é possível criar uma conta com `POST /auth/register`.

## Endpoints

| Método | Rota | Acesso |
|---|---|---|
| GET | `/status` | Público |
| POST | `/auth/register` | Público |
| POST | `/auth/login` | Público |
| GET | `/auth/me` | JWT |
| GET, POST | `/categories` | POST exige JWT |
| GET | `/categories/:id` | Público |
| GET, POST | `/products` | POST exige JWT |
| GET, PATCH, DELETE | `/products/:id` | PATCH/DELETE exigem JWT |
| GET | `/products/:id/stock` | Público |
| GET | `/search/products` | Público |
| GET, DELETE | `/cart` | JWT |
| POST | `/cart/items` | JWT |
| PATCH, DELETE | `/cart/items/:productId` | JWT |
| GET, POST | `/orders` | JWT |
| GET | `/orders/:id` | JWT |
| PATCH | `/orders/:id/status` | JWT |
| GET, PATCH | `/users/me` | JWT |

As listas de produtos aceitam `category`, `minPrice`, `maxPrice`, `search`, `page` e `limit`. A busca aceita `q`, `category`, `minPrice`, `maxPrice`, `page` e `limit`. `GET /orders` aceita filtro `status`.

## Exemplos

```bash
curl 'http://localhost:3000/products?category=Computers&minPrice=500&maxPrice=5000&page=1&limit=10'
curl 'http://localhost:3000/search/products?q=notebook&category=Computers&minPrice=1000&maxPrice=5000'
curl http://localhost:3000/status
curl http://localhost:3000/cart -H 'Authorization: Bearer SEU_TOKEN'
curl -X POST http://localhost:3000/cart/items -H 'Authorization: Bearer SEU_TOKEN' -H 'Content-Type: application/json' -d '{"productId":10,"quantity":2}'
curl -X POST http://localhost:3000/orders -H 'Authorization: Bearer SEU_TOKEN'
```

Exemplo de resposta paginada: `{"items":[{"id":1,"name":"Notebook Pro 15 1","categoryId":1,"price":49.9,"stock":20,"createdAt":"..."}],"page":1,"limit":10,"total":100,"totalPages":10}`. Um pedido contém `id`, `userId`, `items`, `total`, `status` e `createdAt`.

## Swagger / OpenAPI

Abra [http://localhost:3000/api-docs](http://localhost:3000/api-docs). A especificação JSON fica em `/api-docs/openapi.json`. No Swagger UI, use **Authorize** e informe o JWT para explorar rotas protegidas.

## Testes automatizados

```bash
npm test
```

Os testes usam Jest e Supertest e executam localmente sem serviços externos. Eles ficam em `tests/api`.

## Testes de performance (k6)

Os testes de carga ficam em `tests/performance`:

```
tests/performance/
├── modelo-fechado.js                 → carga baseada em usuários virtuais (stages)
├── modelo-aberto.js                  → carga baseada em throughput (constant-arrival-rate)
├── helpers/
│   ├── config.js                     → BASE_URL centralizada
│   └── requests/
│       ├── login.js                  → request de login modularizada
│       └── register.js               → request de cadastro modularizada
├── fixtures/filtros-produtos.json    → massa de dados lida via SharedArray
├── relatorios/                       → web dashboards exportados (HTML)
└── bonus/
    ├── slo-endpoints.js              → teste de modelo aberto para encontrar endpoints fora do SLO
    ├── EVIDENCIAS.md                 → documento com as evidências do bônus
    └── evidencias/                   → dashboards e prints das execuções de cada endpoint
```

### Como executar

Com a API rodando (`npm start`), informe o usuário e a senha usados no login por variáveis de ambiente (`EMAIL` e `SENHA`):

```bash
k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 tests/performance/modelo-fechado.js
k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 tests/performance/modelo-aberto.js
```

Para apontar para outra URL, acrescente `-e BASE_URL=http://outro-host:3000`.

Para gerar o web dashboard (PowerShell):

```powershell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; $env:K6_WEB_DASHBOARD_EXPORT="tests/performance/relatorios/modelo-fechado.html"; k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 tests/performance/modelo-fechado.js
```

Relatórios de uma execução de cada teste: [modelo-fechado.html](tests/performance/relatorios/modelo-fechado.html) e [modelo-aberto.html](tests/performance/relatorios/modelo-aberto.html).

### Onde cada conceito foi aplicado

| Conceito | Onde | Explicação |
|---|---|---|
| Ramp-up e ramp-down (stages) | `modelo-fechado.js`, `options.stages` | Sobe de 0 a 10 VUs em 10s, mantém 10 VUs por 30s e desce para 0 em 10s. |
| Think time (sleep) | `modelo-fechado.js`, função default, após cada request | `sleep(1)` após o cadastro, a listagem de produtos e a consulta do usuário, simulando o tempo de pensamento do usuário. |
| Checks | `modelo-fechado.js` e `modelo-aberto.js`, função default, após cada request | Validam o status code de cada request (201 no cadastro, 200 nas consultas). |
| Thresholds | `modelo-fechado.js` e `modelo-aberto.js`, `options.thresholds` | Média de `http_req_duration` abaixo de 400ms e `http_req_failed` abaixo de 1% (SLO da API). |
| Geração dinâmica de dados únicos | `modelo-fechado.js`, função default, constante `emailUnico` usada no cadastro | O e-mail do `POST /auth/register` combina `exec.vu.idInTest`, `exec.vu.iterationInInstance` e `Date.now()`, então nunca se repete, nem entre execuções. |
| Reaproveitamento de dados de outra request | `modelo-fechado.js` e `modelo-aberto.js`, função `setup()` e headers do `GET /users/me` | O token extraído da resposta do login (`resLogin.json('token')`) é enviado no header `Authorization: Bearer` do `GET /users/me`. |
| Variáveis de ambiente | Início de `modelo-fechado.js` e `modelo-aberto.js` (`EMAIL` e `SENHA`); `helpers/config.js` (`BASE_URL`) | `__ENV.EMAIL` e `__ENV.SENHA` trazem o usuário e a senha do login, que não ficam no código e são passados no comando de execução (`-e`). `__ENV.BASE_URL` define a URL da API em um único lugar; se não for informada, usa `http://localhost:3000`. |
| Massa de dados externa com SharedArray | `modelo-fechado.js`, constante `filtros` (início do arquivo) e listagem de produtos na função default | O `SharedArray` lê `fixtures/filtros-produtos.json`; a cada iteração um filtro aleatório (categoria e faixa de preço) é usado no `GET /products`. |
| Função setup | `modelo-fechado.js` e `modelo-aberto.js`, função `setup()` | Faz o login uma única vez antes do teste, com o usuário e a senha das variáveis de ambiente, e retorna o token, recebido pela função default no parâmetro `data`. |
| Métrica customizada | `modelo-fechado.js`, constante `postRegisterDuration` (início do arquivo) e cadastro na função default | Trend `post_register_duration`, alimentada com `res.timings.duration` do cadastro, mostra a duração só desse endpoint. |
| Modelo fechado | `modelo-fechado.js`, `options.stages` | Carga definida pela quantidade de usuários virtuais (stages). |
| Modelo aberto | `modelo-aberto.js`, `options.scenarios` (cenário `taxa_constante`) | Cenário `constant-arrival-rate` mantendo 20 requisições por segundo por 30s, com `preAllocatedVUs` e `maxVUs`; sem think time. |
| Modularização | `helpers/requests/login.js`, `helpers/requests/register.js` e `helpers/config.js`, importados no início dos scripts | As funções `realizarLogin(email, senha)` e `cadastrarUsuario(nome, email, senha)` ficam em módulos separados, exportadas com `export default` e importadas sem chaves. A constante `BASE_URL` fica em `config.js`, com export nomeado, e é importada com chaves (`import { BASE_URL }`) nos scripts e nos helpers. |

### Bônus: endpoints fora do SLO

O script [`bonus/slo-endpoints.js`](tests/performance/bonus/slo-endpoints.js) aplica carga de modelo aberto (`ramping-arrival-rate`, de 10 até 80 req/s) em um endpoint por execução, escolhido pela variável de ambiente `ENDPOINT`. Os thresholds são o próprio SLO (média de até 400 ms e até 1% de erros).

| Endpoint | Duração média | Taxa de erros |
|---|---:|---:|
| `GET /products` | **597,70 ms** | 0,00% |
| `GET /search/products` | **1,23 s** | 0,00% |
| `GET /orders` | 55,04 ms | **24,10%** |

As evidências completas (requests, carga aplicada, prints das execuções, dashboards) estão em [`EVIDENCIAS.md`](tests/performance/bonus/EVIDENCIAS.md).

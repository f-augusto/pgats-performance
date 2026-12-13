# Bônus — endpoints fora do SLO

## SLO esperado para todos os endpoints

- Latência/duração média das requests de até **400 ms**
- Até **1%** de erros da aplicação

## Endpoints encontrados

| Endpoint | Duração média | Taxa de erros | Resultado |
|---|---:|---:|---|
| `GET /products` | **597,70 ms** | 0,00% | ✗ Latência acima do SLO |
| `GET /search/products?q=Notebook` | **1,23 s** | 0,00% | ✗ Latência acima do SLO |
| `GET /orders` | 55,04 ms | **24,10%** | ✗ Erros acima do SLO |

Os três endpoints funcionam bem com pouca carga e passam a violar o SLO conforme o throughput aumenta.

## Como o teste foi feito

Script: [`slo-endpoints.js`](slo-endpoints.js).

- **Modelo aberto**, com o executor `ramping-arrival-rate`: a carga é uma taxa de requisições por segundo que sobe aos poucos, para mostrar a partir de quando o endpoint degrada.
- **Um endpoint por execução**, escolhido pela variável de ambiente `ENDPOINT`. Assim, `http_req_duration` e `http_req_failed` medem apenas aquele endpoint (fora a única requisição de login do `setup()`).
- **Somente requests válidas**: `GET` autenticado com o token do admin, obtido no `setup()`. Nenhum erro é causado pelo teste, como body inválido ou carrinho vazio.
- **Thresholds iguais ao SLO**: `http_req_duration: ['avg<400']` e `http_req_failed: ['rate<0.01']`. Quando o endpoint viola o SLO, o k6 marca o threshold com ✗.

Carga aplicada (stages de throughput):

| Stage | Duração | Taxa ao final |
|---|---|---|
| Início | — | 10 req/s |
| 1 | 30s | 30 req/s |
| 2 | 30s | 60 req/s |
| 3 | 30s | 80 req/s |
| 4 | 30s | 80 req/s (mantém) |
| 5 | 10s | 0 req/s |

Request realizada para cada endpoint:

```js
export default function (data) {
  const res = http.get(`${BASE_URL}${ENDPOINT}`, {
    headers: { Authorization: `Bearer ${data}` },
  });
  check(res, { 'status deve ser 200': (r) => r.status === 200 });
}
```

Comandos (PowerShell), com a API rodando:

```powershell
$env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_PERIOD="2s"; $env:K6_WEB_DASHBOARD_EXPORT="tests/performance/bonus/evidencias/products.html"; k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 -e ENDPOINT=/products tests/performance/bonus/slo-endpoints.js
$env:K6_WEB_DASHBOARD_EXPORT="tests/performance/bonus/evidencias/search-products.html"; k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 -e "ENDPOINT=/search/products?q=Notebook" tests/performance/bonus/slo-endpoints.js
$env:K6_WEB_DASHBOARD_EXPORT="tests/performance/bonus/evidencias/orders.html"; k6 run -e EMAIL=admin@ecommerce.local -e SENHA=123456 -e ENDPOINT=/orders tests/performance/bonus/slo-endpoints.js
```

## Evidências por endpoint

Os prints das execuções no terminal estão na pasta [`evidencias/`](evidencias/): `exec1.jpg` (`GET /products`), `exec2.jpg` (`GET /search/products`) e `exec3.jpg` (`GET /orders`).

### 1. `GET /products`: latência acima do SLO

```
  █ THRESHOLDS

    http_req_duration
    ✗ 'avg<400' avg=597.7ms

    http_req_failed
    ✓ 'rate<0.01' rate=0.00%

    http_req_duration..............: avg=597.7ms  min=3.01ms  med=801.15ms max=817.43ms p(90)=809.05ms p(95)=811.44ms
    http_req_failed................: 0.00%  0 out of 6834
    http_reqs......................: 6834   52.739448/s
```

- Média de **597,70 ms**, contra até 400 ms esperados. A mediana e o P95 ficam em torno de **800 ms**.
- O mínimo de 3,01 ms mostra que, com pouca carga, o endpoint é rápido; a latência sobe conforme a taxa de requisições aumenta. O gráfico de duração das requests no dashboard mostra essa evolução ao longo do teste.
- Dashboard: [`evidencias/products.html`](evidencias/products.html).

### 2. `GET /search/products`: latência acima do SLO

```
  █ THRESHOLDS

    http_req_duration
    ✗ 'avg<400' avg=1.23s

    http_req_failed
    ✓ 'rate<0.01' rate=0.00%

    http_req_duration..............: avg=1.23s min=0s      med=2s max=2.02s p(90)=2.01s p(95)=2.01s
    http_req_failed................: 0.00%  0 out of 6738
    http_reqs......................: 6738   52.000755/s
    dropped_iterations.............: 112    0.864364/s
```

- Média de **1,23 s**, mais de 3 vezes o SLO. A mediana e o P95 ficam em **2 s**.
- A degradação é **abrupta**: com pouca carga as respostas são rápidas (o mínimo registrado ficou próximo de zero) e, com a taxa alta, saltam para cerca de 2 s (mediana e P95). O gráfico de duração das requests no dashboard mostra o momento da mudança.
- Com respostas de 2 s, o k6 precisou de até 162 VUs para tentar manter a taxa e ainda descartou 112 iterações (`dropped_iterations`).
- Dashboard: [`evidencias/search-products.html`](evidencias/search-products.html).

### 3. `GET /orders`: erros acima do SLO

```
  █ THRESHOLDS

    http_req_duration
    ✓ 'avg<400' avg=55.04ms

    http_req_failed
    ✗ 'rate<0.01' rate=24.10%

    ✗ status deve ser 200
      ↳  75% — ✓ 5198 / ✗ 1651

    http_req_failed................: 24.10% 1651 out of 6850
```

- **24,10%** das requests falharam, contra até 1% esperado. A latência ficou dentro do SLO.
- As falhas são **erros da aplicação**: a request é sempre a mesma, um `GET` válido com token válido, e a API responde **503** com a mensagem `Falha temporária ao processar a solicitação`.
- Os erros aparecem conforme a carga aumenta. O gráfico de requests com falha no dashboard mostra a evolução ao longo do teste.
- Dashboard: [`evidencias/orders.html`](evidencias/orders.html).

## Comparação com pouca carga

No teste de modelo fechado (`modelo-fechado.js`), que gera cerca de 8 req/s, o `GET /products` faz parte do fluxo e todas as requests ficaram dentro do SLO (média geral de cerca de 36 ms e 0% de falhas). Isso confirma que o problema não está na request, e sim no comportamento dos endpoints **sob carga**.

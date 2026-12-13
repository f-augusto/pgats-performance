import http from 'k6/http';
import { sleep, check } from 'k6';
import exec from 'k6/execution';
import { SharedArray } from 'k6/data';
import { Trend } from 'k6/metrics';
import realizarLogin from './helpers/requests/login.js';
import cadastrarUsuario from './helpers/requests/register.js';
import { BASE_URL } from './helpers/config.js';

const EMAIL = __ENV.EMAIL;
const SENHA = __ENV.SENHA;

const filtros = new SharedArray('filtros', () =>
  JSON.parse(open('./fixtures/filtros-produtos.json'))
);

const postRegisterDuration = new Trend('post_register_duration');

export const options = {
  stages: [
    { duration: '10s', target: 10 },
    { duration: '30s', target: 10 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['avg<400'],
    http_req_failed: ['rate<0.01'],
  },
};

export function setup() {
  const resLogin = realizarLogin(EMAIL, SENHA);
  return resLogin.json('token');
}

export default function (data) {
  // Cadastro de usuário com e-mail único
  const emailUnico = `usuario_${exec.vu.idInTest}_${exec.vu.iterationInInstance}_${Date.now()}@teste.com`;
  const resRegister = cadastrarUsuario('Usuario Teste', emailUnico, '123456');
  check(resRegister, { 'post register: status deve ser 201': (r) => r.status === 201 });
  postRegisterDuration.add(resRegister.timings.duration);
  sleep(1);

  // Listagem de produtos com filtro lido do arquivo externo
  const filtro = filtros[Math.floor(Math.random() * filtros.length)];
  const resProducts = http.get(
    `${BASE_URL}/products?category=${filtro.category}&minPrice=${filtro.minPrice}&maxPrice=${filtro.maxPrice}`
  );
  check(resProducts, { 'get products: status deve ser 200': (r) => r.status === 200 });
  sleep(1);

  // Consulta do usuário logado usando o token obtido no setup
  const resMe = http.get(`${BASE_URL}/users/me`, {
    headers: { Authorization: `Bearer ${data}` },
  });
  check(resMe, { 'get users/me: status deve ser 200': (r) => r.status === 200 });
  sleep(1);
}

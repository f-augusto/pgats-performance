import http from 'k6/http';
import { check } from 'k6';
import realizarLogin from './helpers/requests/login.js';
import { BASE_URL } from './helpers/config.js';

const EMAIL = __ENV.EMAIL;
const SENHA = __ENV.SENHA;

export const options = {
  scenarios: {
    taxa_constante: {
      executor: 'constant-arrival-rate',
      duration: '30s',
      rate: 20,
      timeUnit: '1s',
      preAllocatedVUs: 10,
      maxVUs: 20,
    },
  },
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
  const resMe = http.get(`${BASE_URL}/users/me`, {
    headers: { Authorization: `Bearer ${data}` },
  });
  check(resMe, { 'get users/me: status deve ser 200': (r) => r.status === 200 });
}

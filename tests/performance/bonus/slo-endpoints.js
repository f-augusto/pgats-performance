import http from 'k6/http';
import { check } from 'k6';
import realizarLogin from '../helpers/requests/login.js';
import { BASE_URL } from '../helpers/config.js';

const EMAIL = __ENV.EMAIL;
const SENHA = __ENV.SENHA;
const ENDPOINT = __ENV.ENDPOINT;

export const options = {
  scenarios: {
    rampa_de_taxa: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 200,
      stages: [
        { duration: '30s', target: 30 },
        { duration: '30s', target: 60 },
        { duration: '30s', target: 80 },
        { duration: '30s', target: 80 },
        { duration: '10s', target: 0 },
      ],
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
  const res = http.get(`${BASE_URL}${ENDPOINT}`, {
    headers: { Authorization: `Bearer ${data}` },
  });
  check(res, { 'status deve ser 200': (r) => r.status === 200 });
}

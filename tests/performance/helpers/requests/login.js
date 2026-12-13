import http from 'k6/http';
import { BASE_URL } from '../config.js';

function realizarLogin(email, senha) {
  return http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: email,
      password: senha,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

export default realizarLogin;

import http from 'k6/http';
import { BASE_URL } from '../config.js';

function cadastrarUsuario(nome, email, senha) {
  return http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({
      name: nome,
      email: email,
      password: senha,
    }),
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

export default cadastrarUsuario;

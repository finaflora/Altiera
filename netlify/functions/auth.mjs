import {
  createSessionToken,
  getGateConfig,
  hasValidSession,
  isSameOrigin,
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  validateAccessCode
} from '../lib/security.mjs';

function json(statusCode, body, headers = {}) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
    body: JSON.stringify(body)
  };
}

export const handler = async event => {
  if (event.httpMethod !== 'GET' && event.httpMethod !== 'POST') {
    return json(405, { error: 'Método não permitido.' }, { Allow: 'GET, POST' });
  }

  let config;
  try {
    config = getGateConfig();
  } catch (error) {
    console.error('Configuração de acesso ausente ou inválida:', error.message);
    return json(503, { error: 'O acesso ainda não foi configurado no Netlify.' });
  }

  if (event.httpMethod === 'GET') {
    return json(200, { authenticated: hasValidSession(event, config.sessionSecret) });
  }

  if (!isSameOrigin(event)) return json(403, { error: 'Origem da solicitação não permitida.' });
  if (typeof event.body !== 'string' || Buffer.byteLength(event.body) > 2048) {
    return json(400, { error: 'Solicitação inválida.' });
  }

  let input;
  try {
    input = JSON.parse(event.body);
  } catch {
    return json(400, { error: 'Solicitação inválida.' });
  }
  if (!validateAccessCode(input?.code, config.accessCode)) {
    return json(401, { error: 'Código de acesso inválido.' });
  }

  const token = createSessionToken(config.sessionSecret);
  return json(200, { authenticated: true }, {
    'Set-Cookie': `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_MAX_AGE_SECONDS}`
  });
};

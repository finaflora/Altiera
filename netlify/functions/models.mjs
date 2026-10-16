import { getGateConfig, hasValidSession } from '../lib/security.mjs';

function json(statusCode, body) {
  return {
    statusCode,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    body: JSON.stringify(body)
  };
}

export const handler = async event => {
  if (event.httpMethod !== 'GET') return json(405, { error: 'Método não permitido.' });

  let sessionSecret;
  try {
    ({ sessionSecret } = getGateConfig());
  } catch (error) {
    console.error('Configuração de acesso ausente ou inválida:', error.message);
    return json(503, { error: 'O acesso ainda não foi configurado no Netlify.' });
  }
  if (!hasValidSession(event, sessionSecret)) return json(401, { error: 'Acesso negado.' });
  if (!process.env.GEMINI_API_KEY) return json(503, { error: 'A chave do provedor de IA não está configurada no Netlify.' });

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  if (!/^[\w.-]{1,100}$/.test(model)) return json(500, { error: 'O modelo de IA configurado é inválido.' });
  return json(200, { models: [{ name: model }] });
};

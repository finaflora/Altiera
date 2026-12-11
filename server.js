'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 4173;
const HOST = '127.0.0.1';
const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Reaproveita os prompts de netlify/functions/chat.mjs para manter a mesma persona.
const chatSource = fs.readFileSync(path.join(__dirname, 'netlify', 'functions', 'chat.mjs'), 'utf8');
function readPrompt(name) {
  const match = chatSource.match(new RegExp(`const ${name} = (\`[\\s\\S]*?\`|'[^'\\n]*');`));
  if (!match) throw new Error(`Prompt ${name} não encontrado em chat.mjs.`);
  return match[1].slice(1, -1);
}
const PERSONALITY = readPrompt('PERSONALITY');
const VOICE_INSTRUCTIONS = readPrompt('VOICE_INSTRUCTIONS');
const DEEP_MODE_INSTRUCTIONS = readPrompt('DEEP_MODE_INSTRUCTIONS');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8'
};
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

function sendJson(res, status, body) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(body));
}

function isSameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function validateMessages(messages) {
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > 12) return false;
  let totalBytes = 0;
  for (const message of messages) {
    if (!message || !['user', 'assistant'].includes(message.role) ||
        typeof message.content !== 'string' || !message.content.trim() || message.content.length > 16000) {
      return false;
    }
    totalBytes += Buffer.byteLength(message.content);
    if (totalBytes > 48 * 1024) return false;
  }
  return messages[messages.length - 1].role === 'user';
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function handleModels(res) {
  try {
    const upstream = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(5000) });
    if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
    const data = await upstream.json();
    const models = (data.models || []).map(model => ({ name: model.name }));
    sendJson(res, 200, { models });
  } catch (error) {
    console.error('Falha ao consultar o Ollama:', error.message);
    sendJson(res, 502, { error: 'Não consegui falar com o Ollama. Verifique se ele está instalado e em execução.' });
  }
}

async function handleChat(req, res) {
  if (!isSameOrigin(req)) return sendJson(res, 403, { error: 'Origem da solicitação não permitida.' });

  let input;
  try {
    input = JSON.parse(await readBody(req, 128 * 1024));
  } catch {
    return sendJson(res, 400, { error: 'A solicitação não contém JSON válido ou é grande demais.' });
  }
  if (!validateMessages(input?.messages) ||
      (input.deepMode !== undefined && typeof input.deepMode !== 'boolean') ||
      typeof input.model !== 'string' || !/^[\w.:/-]{1,100}$/.test(input.model)) {
    return sendJson(res, 400, { error: 'A conversa contém mensagens inválidas ou longas demais.' });
  }

  const system = [PERSONALITY, VOICE_INSTRUCTIONS, input.deepMode ? DEEP_MODE_INSTRUCTIONS : '']
    .filter(Boolean).join('\n\n');
  const controller = new AbortController();
  res.on('close', () => controller.abort());

  let upstream;
  try {
    upstream = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: input.model,
        stream: true,
        think: false,
        messages: [{ role: 'system', content: system }, ...input.messages],
        options: {
          num_ctx: 4096,
          ...(input.deepMode ? { temperature: 0.25, num_predict: 1536 } : { num_predict: 1024 })
        }
      }),
      signal: controller.signal
    });
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error('Falha ao chamar o Ollama:', error.message);
    return sendJson(res, 502, { error: 'Não consegui falar com o Ollama. Verifique se ele está em execução.' });
  }
  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '');
    console.error(`Ollama respondeu com HTTP ${upstream.status}: ${detail.slice(0, 200)}`);
    return sendJson(res, 502, { error: 'O Ollama não conseguiu gerar a resposta. Verifique se o modelo está baixado.' });
  }

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/x-ndjson; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  try {
    for await (const chunk of upstream.body) res.write(chunk);
  } catch (error) {
    if (!controller.signal.aborted) res.write(`${JSON.stringify({ error: 'O fluxo de resposta foi interrompido.' })}\n`);
  }
  res.end();
}

function serveStatic(req, res) {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const file = path.resolve(PUBLIC_DIR, relative);
  if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) {
    return sendJson(res, 403, { error: 'Acesso negado.' });
  }
  fs.readFile(file, (error, data) => {
    if (error) return sendJson(res, 404, { error: 'Não encontrado.' });
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname === '/api/auth' && req.method === 'GET') {
      return sendJson(res, 200, { authenticated: true, local: true });
    }
    if (pathname === '/api/models' && req.method === 'GET') return await handleModels(res);
    if (pathname === '/api/chat' && req.method === 'POST') return await handleChat(req, res);
    if (pathname.startsWith('/api/')) return sendJson(res, 405, { error: 'Método não permitido.' });
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'Método não permitido.' });
    return serveStatic(req, res);
  } catch (error) {
    console.error('Erro inesperado:', error);
    if (!res.headersSent) sendJson(res, 500, { error: 'Erro interno.' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Altiera local em http://${HOST}:${PORT} (Ollama: ${OLLAMA_URL})`);
});

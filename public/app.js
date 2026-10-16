const elements = {
  status: document.querySelector('#connection-status'),
  statusLabel: document.querySelector('#status-label'),
  model: document.querySelector('#model-select'),
  welcome: document.querySelector('#welcome'),
  messages: document.querySelector('#messages'),
  input: document.querySelector('#message-input'),
  form: document.querySelector('#chat-form'),
  send: document.querySelector('#send-button'),
  sendLabel: document.querySelector('#send-label'),
  deepModeToggle: document.querySelector('#deep-mode-toggle'),
  deepModeStatus: document.querySelector('#deep-mode-status'),
  error: document.querySelector('#error-banner'),
  shell: document.querySelector('.app-shell'),
  accessGate: document.querySelector('#access-gate'),
  accessForm: document.querySelector('#access-form'),
  accessCode: document.querySelector('#access-code'),
  accessError: document.querySelector('#access-error'),
  accessSubmit: document.querySelector('#access-submit'),
  privacyTitle: document.querySelector('.privacy-note strong'),
  privacyText: document.querySelector('.privacy-note small'),
  disclaimer: document.querySelector('#ai-disclaimer')
};

const STORAGE_KEY = 'altiera.messages.v5';
const MODEL_KEY = 'altiera.model.v1';
const DEEP_MODE_KEY = 'altiera.deepMode.v1';
let conversation = loadConversation();
let deepMode = loadDeepMode();
let activeController = null;
const svgNamespace = 'http://www.w3.org/2000/svg';
const facePaths = [
  ['face-hair', 'M10 33 6.2 27.5 5 14.2 8.4 5.8 16 2.6l8.3 1.3 6.2 8-1.2 13.2L25 34l-2.4-10.5-1.7-8.7-5.2-2.1-4.1 3.4-.4 8.6z'],
  ['face-shape', 'm11.8 11.8 5.7-2.5 6.4 3 .8 8.5-2.2 6.8-4.8 4.3-5-4.8-2.6-7.3z'],
  ['face-eye', 'm12 18.3 5-1.7-1.5 2.3-3.5.6zm7.2-1.7 5 1.7v1.2l-3.5-.6z'],
  ['face-interference', 'M4 9h28M3 13h30M3 17h30M3 21h30M4 25h28M7 29h22'],
  ['face-cut', 'm6 12 9 3-5 2 9 2-7 3 10 2M25 8l-5 5 7 1-5 4 6 3'],
  ['face-hairline', 'm8 8 4 5m11-8-2 6m8 5-4 3M8 22l4 2m14 4-6 1']
];

function appendFaceIcon(container) {
  const icon = document.createElementNS(svgNamespace, 'svg');
  icon.setAttribute('class', 'face-icon');
  icon.setAttribute('viewBox', '0 0 36 36');
  icon.setAttribute('aria-hidden', 'true');
  for (const [className, data] of facePaths) {
    const path = document.createElementNS(svgNamespace, 'path');
    path.setAttribute('class', className);
    path.setAttribute('d', data);
    icon.append(path);
  }
  container.append(icon);
}

function loadConversation() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.some(message =>
      !message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string'
    )) throw new Error('Formato de conversa inválido.');
    return parsed;
  } catch (error) {
    console.error('Não foi possível carregar o histórico local:', error);
    showError(`Não consegui ler o histórico salvo neste navegador: ${error.message}`);
    return [];
  }
}

function loadDeepMode() {
  try {
    return localStorage.getItem(DEEP_MODE_KEY) === 'true';
  } catch (error) {
    console.error('Não foi possível carregar a preferência do modo detalhado:', error);
    showError(`Não consegui ler a preferência do modo detalhado: ${error.message}`);
    return false;
  }
}

function setDeepMode(enabled) {
  deepMode = enabled;
  elements.deepModeToggle.setAttribute('aria-pressed', String(enabled));
  elements.deepModeStatus.textContent = enabled
    ? 'MODO DETALHADO ATIVO'
    : 'MODO DETALHADO DESATIVADO';
  elements.deepModeStatus.classList.toggle('active', enabled);
  try {
    localStorage.setItem(DEEP_MODE_KEY, String(enabled));
  } catch (error) {
    console.error('Não foi possível salvar a preferência do modo detalhado:', error);
    showError(`O modo foi alterado, mas não consegui salvar essa preferência: ${error.message}`);
  }
}

function saveConversation() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversation));
  } catch (error) {
    showError(`Não consegui salvar o histórico neste navegador: ${error.message}`);
  }
}

function showError(message) {
  elements.error.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.textContent = '';
  elements.error.hidden = true;
}

function setConnection(connected, label) {
  elements.status.classList.toggle('online', connected);
  elements.status.classList.toggle('offline', !connected);
  elements.statusLabel.textContent = label;
}

function updateLayout() {
  const hasConversation = conversation.length > 0;
  elements.welcome.classList.toggle('hidden', hasConversation);
  elements.messages.classList.toggle('active', hasConversation);
  elements.messages.replaceChildren();
  for (const message of conversation) addMessage(message.role, message);
  scrollToBottom();
}

function addMessage(role, message, typing = false) {
  const article = document.createElement('article');
  article.className = `message ${role}`;

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.setAttribute('aria-hidden', 'true');
  if (role === 'assistant') appendFaceIcon(avatar);
  else avatar.textContent = 'VOCÊ';

  const body = document.createElement('div');
  body.className = 'message-content';

  const meta = document.createElement('div');
  meta.className = 'message-meta';
  meta.textContent = role === 'assistant'
    ? (message.mode === 'deep' ? 'ALTIERA · BLACKWALL GATEWAY' : 'ALTIERA')
    : 'VOCÊ';

  const text = document.createElement('div');
  text.className = 'message-text';
  if (typing) {
    text.innerHTML = '<span class="typing-indicator" aria-label="Altiera está pensando"><i></i><i></i><i></i></span>';
  } else {
    text.textContent = message.content;
  }

  body.append(meta, text);
  article.append(avatar, body);
  elements.messages.append(article);
  scrollToBottom();
  return text;
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    document.querySelector('#conversation').scrollTop = document.querySelector('#conversation').scrollHeight;
  });
}

function setBusy(busy) {
  const generating = busy && activeController;
  elements.input.disabled = busy && !generating;
  elements.model.disabled = busy || elements.model.options.length === 0;
  elements.send.disabled = !busy && (elements.input.disabled || !elements.input.value.trim());
  elements.send.classList.toggle('stop', Boolean(generating));
  elements.sendLabel.textContent = generating ? 'PARAR' : 'ENVIAR';
  elements.send.setAttribute('aria-label', generating ? 'Parar resposta' : 'Enviar mensagem');
}

function selectModelName() {
  return elements.model.value;
}

async function loadModels() {
  try {
    const response = await fetch('/api/models');
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Não foi possível consultar os modelos.');
    if (!Array.isArray(payload.models) || payload.models.length === 0) {
      throw new Error('Nenhum modelo está disponível no núcleo Rogue AI.');
    }

    const savedModel = localStorage.getItem(MODEL_KEY);
    elements.model.replaceChildren();
    for (const model of payload.models) {
      const option = document.createElement('option');
      option.value = model.name;
      option.textContent = `ROGUE AI · ${model.name}`;
      elements.model.append(option);
    }
    if (savedModel && payload.models.some(model => model.name === savedModel)) {
      elements.model.value = savedModel;
    } else {
      const preferred = payload.models.find(model => model.name.startsWith('qwen3:1.7b'));
      if (preferred) elements.model.value = preferred.name;
    }
    elements.model.disabled = false;
    elements.input.disabled = false;
    setConnection(true, 'ROGUE AI CONECTADA');
    setBusy(false);
    elements.input.focus();
  } catch (error) {
    console.error('Falha ao conectar com o núcleo Rogue AI:', error);
    setConnection(false, 'ROGUE AI DESCONECTADA');
    showError(`Não consegui conectar ao núcleo Rogue AI. Verifique a configuração do provedor e tente atualizar a página. ${error.message}`);
  }
}

async function checkAccess() {
  try {
    const response = await fetch('/api/auth', { headers: { Accept: 'application/json' } });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Não foi possível verificar o acesso.');
    if (payload.authenticated) {
      if (payload.local) {
        elements.privacyTitle.textContent = '100% LOCAL';
        elements.privacyText.textContent = 'Suas conversas não saem daqui.';
        elements.disclaimer.textContent = 'Digite blackwall gateway ou bg, ou use o botão para alternar respostas detalhadas. A Altiera é uma IA local e pode errar.';
      }
      elements.accessGate.hidden = true;
      elements.shell.inert = false;
      await loadModels();
      return;
    }
    setConnection(false, 'ACESSO RESTRITO');
    elements.accessCode.focus();
  } catch (error) {
    console.error('Falha ao verificar acesso:', error);
    elements.accessError.textContent = error.message;
    elements.accessError.hidden = false;
    elements.accessCode.focus();
  }
}

elements.accessForm.addEventListener('submit', async event => {
  event.preventDefault();
  elements.accessSubmit.disabled = true;
  elements.accessError.hidden = true;
  try {
    const response = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ code: elements.accessCode.value })
    });
    const payload = await response.json();
    if (!response.ok || !payload.authenticated) {
      throw new Error(payload.error || 'Código de acesso inválido.');
    }
    elements.accessCode.value = '';
    elements.accessGate.hidden = true;
    elements.shell.inert = false;
    await loadModels();
  } catch (error) {
    console.error('Falha ao autenticar:', error);
    elements.accessError.textContent = error.message;
    elements.accessError.hidden = false;
    elements.accessCode.select();
  } finally {
    elements.accessSubmit.disabled = false;
  }
});

async function submitMessage(text) {
  const value = text.trim();
  const command = value.toLocaleLowerCase('pt-BR').replace(/^\//, '');
  if (command === 'blackwall gateway' || command === 'bg') {
    setDeepMode(!deepMode);
    elements.input.value = '';
    resizeInput();
    elements.send.disabled = true;
    elements.input.focus();
    return;
  }
  if (!value || activeController || !selectModelName()) return;
  clearError();
  conversation.push({ role: 'user', content: value });
  const requestDeepMode = deepMode;
  const assistantMessage = {
    role: 'assistant',
    content: '',
    mode: requestDeepMode ? 'deep' : 'normal'
  };
  conversation.push(assistantMessage);
  saveConversation();
  updateLayout();
  const answerElement = elements.messages.lastElementChild.querySelector('.message-text');

  activeController = new AbortController();
  setBusy(true);
  elements.input.value = '';
  resizeInput();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectModelName(),
        messages: conversation.slice(-12, -1).map(({ role, content }) => ({ role, content })),
        deepMode: requestDeepMode
      }),
      signal: activeController.signal
    });
    if (!response.ok) {
      let detail;
      try {
        detail = await response.json();
      } catch {
        detail = { error: `O núcleo Rogue AI respondeu com status ${response.status}.` };
      }
      throw new Error(detail.error || `O núcleo Rogue AI respondeu com status ${response.status}.`);
    }
    if (!response.body) throw new Error('O núcleo Rogue AI não iniciou o fluxo de resposta.');

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let receivedText = '';

    while (true) {
      const { done, value: chunk } = await reader.read();
      buffer += decoder.decode(chunk, { stream: !done });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.trim()) continue;
        const part = JSON.parse(line);
        if (part.error) throw new Error(part.error);
        const token = part.message?.content || '';
        if (token) {
          receivedText += token;
          assistantMessage.content = receivedText;
          answerElement.textContent = receivedText;
          scrollToBottom();
        }
      }
      if (done) break;
    }
    if (buffer.trim()) {
      const finalPart = JSON.parse(buffer);
      if (finalPart.error) throw new Error(finalPart.error);
      const finalToken = finalPart.message?.content || '';
      if (finalToken) {
        receivedText += finalToken;
        assistantMessage.content = receivedText;
        answerElement.textContent = receivedText;
      }
    }
    if (!receivedText) throw new Error('O núcleo Rogue AI encerrou a resposta sem retornar texto.');
    saveConversation();
  } catch (error) {
    if (error.name === 'AbortError') {
      if (!assistantMessage.content) conversation.pop();
      saveConversation();
      updateLayout();
    } else {
      console.error('Falha ao gerar resposta:', error);
      if (!assistantMessage.content) conversation.pop();
      saveConversation();
      updateLayout();
      showError(`A resposta falhou. ${error.message}`);
    }
  } finally {
    activeController = null;
    setBusy(false);
    elements.input.focus();
  }
}

function resizeInput() {
  elements.input.style.height = 'auto';
  elements.input.style.height = `${Math.min(elements.input.scrollHeight, 150)}px`;
}

elements.form.addEventListener('submit', event => {
  event.preventDefault();
  if (activeController) {
    activeController.abort();
    return;
  }
  void submitMessage(elements.input.value);
});

elements.input.addEventListener('input', () => {
  resizeInput();
  elements.send.disabled = !elements.input.value.trim() && !activeController;
});

elements.input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    if (!activeController) elements.form.requestSubmit();
  }
});

elements.model.addEventListener('change', () => {
  try {
    localStorage.setItem(MODEL_KEY, selectModelName());
  } catch (error) {
    showError(`Não consegui salvar sua preferência de modelo: ${error.message}`);
  }
});

document.querySelectorAll('[data-prompt]').forEach(button => {
  button.addEventListener('click', () => {
    elements.input.value = button.dataset.prompt;
    resizeInput();
    elements.send.disabled = false;
    elements.input.focus();
  });
});

elements.deepModeToggle.addEventListener('click', () => {
  setDeepMode(!deepMode);
});

document.querySelector('#new-chat').addEventListener('click', () => {
  if (activeController) activeController.abort();
  conversation = [];
  saveConversation();
  clearError();
  updateLayout();
  elements.input.value = '';
  elements.input.focus();
});

document.querySelector('#clear-chat').addEventListener('click', () => {
  if (activeController) activeController.abort();
  conversation = [];
  saveConversation();
  clearError();
  updateLayout();
  elements.input.value = '';
  elements.send.disabled = true;
  elements.input.focus();
});

document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    document.querySelector('#new-chat').click();
  }
});

updateLayout();
elements.deepModeToggle.setAttribute('aria-pressed', String(deepMode));
elements.deepModeStatus.textContent = deepMode
  ? 'MODO DETALHADO ATIVO'
  : 'MODO DETALHADO DESATIVADO';
elements.deepModeStatus.classList.toggle('active', deepMode);
void checkAccess();

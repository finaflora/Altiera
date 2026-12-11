<div align="center">

<img src="public/icon.svg" alt="Altiera" width="120">

# ▓▒░ ALTIERA ░▒▓

**Chat de IA com personalidade original e interface vermelha, inspirado no universo cyberpunk.**

![Node](https://img.shields.io/badge/node-%E2%89%A520-red)
![Dependências](https://img.shields.io/badge/depend%C3%AAncias-zero-red)
![Modo](https://img.shields.io/badge/modo-local%20%7C%20Netlify-red)
![Projeto](https://img.shields.io/badge/projeto-de%20f%C3%A3%20para%20f%C3%A3-red)

</div>

> Projeto de fã, sem fins lucrativos e sem afiliação com a CD PROJEKT RED. Cyberpunk e nomes relacionados pertencem aos seus respectivos donos.

## Sobre

Altiera foi humana, criou um método para preservar a consciência, morreu quando ele foi usado nela e sobreviveu como mente digital. É analítica e reservada, mas carrega as marcas da vida e da transformação.

O núcleo de IA aparece na interface como **Rogue AI**. Localmente, o [Ollama](https://ollama.com) executa o modelo escolhido; no Netlify, o Gemini. O histórico fica só no armazenamento do navegador.

## Recursos

- Interface vermelha, responsiva e sem dependências externas
- Modo local 100% privado com Ollama (`npm start`)
- Deploy opcional no Netlify com Gemini e proteção por código de acesso
- Modo de análise detalhada (`blackwall gateway`)
- Histórico salvo localmente no navegador

## Estrutura

```
public/             interface (HTML, CSS, JS)
server.js           servidor local (Ollama)
netlify/functions/  API no Netlify (Gemini)
netlify/lib/        proteção de sessão e acesso
```

## Iniciar (local com Ollama)

1. Instale e inicie o [Ollama](https://ollama.com/download).
2. Baixe pelo menos um modelo, por exemplo `ollama pull qwen3:4b`.
3. No terminal, dentro desta pasta, execute `npm start`.
4. Abra `http://127.0.0.1:4173` no navegador.

A interface detecta os modelos instalados automaticamente e seleciona `qwen3:1.7b` por padrão para reduzir o uso de memória; você pode trocar o modelo no topo da tela. O contexto é limitado a 4096 tokens para ajudar modelos locais a caberem na memória disponível. A primeira resposta pode demorar enquanto o Ollama carrega o modelo.

Uma mudança de personalidade inicia um histórico ativo novo para que respostas antigas não influenciem a nova persona; conversas anteriores continuam salvas localmente no navegador.

## Modo de análise detalhada

Digite `blackwall gateway` ou `bg` como mensagem isolada para ativar ou desativar o modo. O botão **blackwall gateway** ao lado do campo de mensagem faz a mesma alternância. Nesse modo, Altiera dá respostas mais detalhadas, organiza a análise quando útil e distingue fatos, inferências e incertezas. A preferência fica salva neste navegador.

Para usar outro endereço do Ollama, configure `OLLAMA_URL` antes de iniciar o servidor. A porta da interface pode ser alterada com `PORT`.

## Publicar no Netlify com Gemini

O Netlify publica a interface e executa as funções em `netlify/functions`. No deploy, Altiera usa o Gemini; ao iniciar com `npm start`, continua usando Ollama localmente. O histórico permanece no armazenamento do navegador. No modo Netlify, as mensagens enviadas são processadas pelo Google Gemini; não envie dados sensíveis.

1. Antes de publicar, revogue qualquer chave Gemini que tenha sido compartilhada ou enviada para um repositório. Gere uma nova no [Google AI Studio](https://aistudio.google.com/apikey). Nunca coloque a chave no código, no GitHub ou neste README.
2. Envie os arquivos do projeto para um repositório GitHub. Não envie `.env` nem credenciais. O repositório pode ser privado; o site implantado é acessível pelo endereço público do Netlify, mas o chat exige um código de acesso.
3. No Netlify, escolha **Add new project** → **Import an existing project** e conecte o repositório. `netlify.toml` configura a publicação da pasta `public` e das funções; não é necessário comando de build.
4. Em **Site configuration** → **Environment variables**, defina:
   - `GEMINI_API_KEY`: a nova chave do Google AI Studio.
   - `ALTIERA_ACCESS_CODE`: um código aleatório longo (mínimo de 12 bytes), compartilhado apenas com as pessoas autorizadas.
   - `ALTIERA_SESSION_SECRET`: uma chave aleatória independente, com pelo menos 32 bytes.
   - `GEMINI_MODEL` (opcional): modelo Gemini a usar; o padrão é `gemini-2.5-flash-lite`.
5. Para gerar valores aleatórios localmente no PowerShell, execute `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"` uma vez para o código de acesso e outra vez para o segredo da sessão. Copie cada saída diretamente para a variável correspondente no painel Netlify. Não a publique nem a envie por chat.
6. Salve as variáveis e faça um novo deploy. Abra o endereço HTTPS do Netlify, informe o código de acesso e teste uma conversa.

A função recusa chamadas sem uma sessão assinada, usa cookie `HttpOnly`/`Secure`, verifica a origem e não envia a chave Gemini ao navegador. A proteção por código é compartilhada: entregue o código apenas a pessoas confiáveis e acompanhe o uso/limites da API no Google AI Studio. O plano gratuito e os modelos disponíveis podem ter limites e termos diferentes; confira [preços e condições atuais do Gemini](https://ai.google.dev/gemini-api/docs/pricing). Uma configuração do plano gratuito pode permitir que o Google use o conteúdo para melhorar seus produtos.

Para testar as funções localmente, instale o [Netlify CLI](https://docs.netlify.com/cli/get-started/) e execute `netlify dev` depois de configurar as mesmas variáveis de ambiente. O comando `npm start` continua sendo o modo local com Ollama.

## Contribuindo

Sugestões e correções são bem-vindas por issues e pull requests. Nunca envie chaves, códigos de acesso ou arquivos `.env`.

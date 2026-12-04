/* Servidor HTTP da aplicação: ficheiros estáticos + API de sincronização Supabase.
   Sem dependências além de @supabase/server (já instalado). Node 20.12+ (testado no 24). */
'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { Readable } = require('node:stream');

const RAIZ = __dirname;
const FICHEIROS_RAIZ = new Set([
  'index.html', 'ementas.html', 'calendario.html', 'manifest.webmanifest', 'icon.svg'
]);
const PASTAS_PUBLICAS = new Set(['css', 'js']);
const EXTENSOES = new Set(['.html', '.css', '.js', '.json', '.svg', '.png', '.jpg', '.ico', '.woff2']);
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

/* Node lê o .env sem dependências; variáveis já definidas no ambiente não são sobrescritas. */
function carregarEnv() {
  if (typeof process.loadEnvFile !== 'function') {
    console.warn('Este Node não suporta process.loadEnvFile; exporta as variáveis SUPABASE_* antes de arrancar.');
    return;
  }
  try {
    process.loadEnvFile(path.join(RAIZ, '.env'));
  } catch (erro) {
    console.warn('Não foi possível ler .env: ' + erro.message);
  }
}
carregarEnv();

const { withSupabase } = require('@supabase/server');

const argumentoPorta = process.argv.find(function (a) { return a.startsWith('--port='); });
const PORTA = Number((argumentoPorta && argumentoPorta.slice(7)) || process.env.PORT || 3000);

function json(res, objeto, estado) {
  const corpo = Buffer.from(JSON.stringify(objeto));
  res.writeHead(estado || 200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': corpo.length,
    'Cache-Control': 'no-store'
  });
  res.end(corpo);
};

/* Só serve os ficheiros de que a app precisa: nunca .env, node_modules, android, etc. */
function caminhoPublico(url) {
  let caminho;
  try {
    caminho = decodeURIComponent(new URL(url, 'http://localhost').pathname);
  } catch (erro) {
    return null;
  }
  if (caminho.includes('\0') || caminho.includes('\\')) return null;
  const limpo = caminho.replace(/^\/+/, '');
  if (!limpo) return 'index.html';
  const partes = limpo.split('/');
  if (partes.some(function (p) { return p === '..' || p === '.' || !p; })) return null;
  if (partes.length === 1) return FICHEIROS_RAIZ.has(partes[0]) ? partes[0] : null;
  if (partes.length === 2 && PASTAS_PUBLICAS.has(partes[0]) &&
      EXTENSOES.has(path.extname(partes[1]).toLowerCase())) return partes.join('/');
  return null;
}

async function servirFicheiro(res, relativo) {
  try {
    const dados = await fs.readFile(path.join(RAIZ, relativo));
    res.writeHead(200, {
      'Content-Type': TIPOS[path.extname(relativo).toLowerCase()] || 'application/octet-stream',
      'Content-Length': dados.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(dados);
  } catch (erro) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Não encontrado.');
  }
}

/* Adapta o pedido Node à API Web Request usada por @supabase/server. */
function paraWebRequest(req) {
  const cabecalhos = new Headers();
  for (const [nome, valor] of Object.entries(req.headers)) {
    if (valor === undefined) continue;
    if (Array.isArray(valor)) valor.forEach(function (v) { cabecalhos.append(nome, v); });
    else cabecalhos.set(nome, valor);
  }
  const metodo = (req.method || 'GET').toUpperCase();
  const corpo = metodo === 'GET' || metodo === 'HEAD' ? undefined : Readable.toWeb(req);
  return new Request('http://' + (req.headers.host || 'localhost') + req.url, {
    method: metodo,
    headers: cabecalhos,
    body: corpo,
    duplex: 'half'
  });
}

async function enviarWebResponse(res, resposta) {
  const corpo = Buffer.from(await resposta.arrayBuffer());
  const cabecalhos = {};
  resposta.headers.forEach(function (valor, nome) { cabecalhos[nome] = valor; });
  res.writeHead(resposta.status, cabecalhos);
  res.end(corpo);
}

/* auth: 'user' verifica o JWT no servidor; ctx.supabase aplica RLS ao utilizador. */
const apiEstado = withSupabase({ auth: 'user' }, async function (req, ctx) {
  const userId = ctx.userClaims && ctx.userClaims.id;
  if (!userId) return Response.json({ erro: 'Sessão inválida.' }, { status: 401 });

  if (req.method === 'GET') {
    const { data, error } = await ctx.supabase
      .from('estados').select('dados, atualizado_em').eq('user_id', userId).maybeSingle();
    if (error) return Response.json({ erro: error.message }, { status: 502 });
    return Response.json({
      dados: data ? data.dados : null,
      atualizadoEm: data ? data.atualizado_em : null
    });
  }

  if (req.method === 'PUT') {
    let corpo;
    try {
      corpo = await req.json();
    } catch (erro) {
      return Response.json({ erro: 'JSON inválido.' }, { status: 400 });
    }
    const dados = corpo && corpo.dados;
    if (!dados || typeof dados !== 'object' || Array.isArray(dados) ||
        !Array.isArray(dados.ementas) || !Array.isArray(dados.eventos)) {
      return Response.json({ erro: 'Estrutura de dados inválida.' }, { status: 400 });
    }
    const { data, error } = await ctx.supabase.from('estados').upsert({
      user_id: userId,
      dados: dados,
      atualizado_em: new Date().toISOString()
    }, { onConflict: 'user_id' }).select('atualizado_em').single();
    if (error) return Response.json({ erro: error.message }, { status: 502 });
    return Response.json({ ok: true, atualizadoEm: data.atualizado_em });
  }

  return Response.json({ erro: 'Método não permitido.' }, { status: 405 });
});

const servidor = http.createServer(async function (req, res) {
  try {
    const url = new URL(req.url || '/', 'http://localhost');

    if (url.pathname === '/api/saude') {
      return json(res, { ok: true, supabase: Boolean(process.env.SUPABASE_URL) });
    }

    if (url.pathname === '/api/config') {
      /* A chave publishable é pública por design; a secret nunca sai do servidor. */
      return json(res, {
        url: process.env.SUPABASE_URL || '',
        chave: process.env.SUPABASE_PUBLISHABLE_KEY || ''
      });
    }

    if (url.pathname === '/api/estado') {
      return await enviarWebResponse(res, await apiEstado(paraWebRequest(req)));
    }

    if (url.pathname.startsWith('/api/')) {
      return json(res, { erro: 'Endpoint desconhecido.' }, 404);
    }

    const relativo = caminhoPublico(req.url || '/');
    if (!relativo) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado.');
    }
    return await servirFicheiro(res, relativo);
  } catch (erro) {
    console.error('Erro no pedido:', erro);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ erro: 'Erro interno do servidor.' }));
    }
  }
});

const faltam = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY']
  .filter(function (nome) { return !process.env[nome]; });
if (faltam.length) console.warn('Aviso: faltam variáveis no .env: ' + faltam.join(', '));

servidor.listen(PORTA, '0.0.0.0', function () {
  const redes = Object.values(os.networkInterfaces()).flat().filter(function (i) {
    return i && i.family === 'IPv4' && !i.internal;
  });
  console.log('Gestor de Ementas: http://localhost:' + PORTA);
  redes.forEach(function (i) { console.log('Na rede: http://' + i.address + ':' + PORTA); });
  console.log('API: /api/estado (GET, PUT) · /api/config · /api/saude');
});

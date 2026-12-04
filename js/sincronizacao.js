/* Sincronização opcional com Supabase. Só aparece quando a app corre via HTTP(S).
   O funcionamento local em file:// continua igual, sem servidor. */
(function () {
  'use strict';

  if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
  if (!window.AppDados || !window.AppUI) return;

  var D = AppDados;
  var U = AppUI;
  var CHAVE = 'gestao-ementas-sessao-v1';
  var secao;
  var sessao = ler();
  var configuracao = null;

  function ler() {
    try { return JSON.parse(localStorage.getItem(CHAVE) || 'null'); }
    catch (erro) { return null; }
  }

  function guardar(valor) {
    sessao = valor;
    try {
      if (valor) localStorage.setItem(CHAVE, JSON.stringify(valor));
      else localStorage.removeItem(CHAVE);
    } catch (erro) { /* modo privado: a sessão dura só esta página */ }
  }

  async function config() {
    if (configuracao) return configuracao;
    var resposta = await fetch('/api/config');
    if (!resposta.ok) throw new Error('Não foi possível ler a configuração do servidor.');
    configuracao = await resposta.json();
    if (!configuracao.url || !configuracao.chave) {
      throw new Error('Faltam chaves Supabase no .env do servidor.');
    }
    return configuracao;
  }

  function endpoint(caminho) {
    return config().then(function (c) {
      return c.url.replace(/\/$/, '') + '/auth/v1/' + caminho;
    });
  }

  function cabecalhos(c) {
    return { 'apikey': c.chave, 'Content-Type': 'application/json' };
  }

  function mensagemErro(dados, resposta) {
    return dados.msg || dados.message || dados.error_description ||
      'Não foi possível completar a operação (' + resposta.status + ').';
  }

  async function entrar(email, senha) {
    var c = await config();
    var resposta = await fetch(await endpoint('token?grant_type=password'), {
      method: 'POST',
      headers: cabecalhos(c),
      body: JSON.stringify({ email: email, password: senha })
    });
    var dados = await resposta.json().catch(function () { return {}; });
    if (!resposta.ok || !dados.access_token) throw new Error(mensagemErro(dados, resposta));
    guardar({
      email: email,
      accessToken: dados.access_token,
      refreshToken: dados.refresh_token,
      expiraEm: Date.now() + (dados.expires_in || 3600) * 1000
    });
  }

  async function token() {
    if (!sessao) return null;
    if (sessao.expiraEm && Date.now() < sessao.expiraEm - 60000) return sessao.accessToken;
    if (!sessao.refreshToken) return null;
    var c = await config();
    var resposta = await fetch(await endpoint('token?grant_type=refresh_token'), {
      method: 'POST',
      headers: cabecalhos(c),
      body: JSON.stringify({ refresh_token: sessao.refreshToken })
    });
    var dados = await resposta.json().catch(function () { return {}; });
    if (!resposta.ok || !dados.access_token) {
      guardar(null);
      throw new Error('Sessão expirada. Entra novamente.');
    }
    guardar({
      email: sessao.email,
      accessToken: dados.access_token,
      refreshToken: dados.refresh_token || sessao.refreshToken,
      expiraEm: Date.now() + (dados.expires_in || 3600) * 1000
    });
    return sessao.accessToken;
  }

  async function enviar() {
    var accessToken = await token();
    if (!accessToken) throw new Error('Entra primeiro com a tua conta Supabase.');
    var resposta = await fetch('/api/estado', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + accessToken },
      body: JSON.stringify({ dados: D.carregar() })
    });
    var dados = await resposta.json().catch(function () { return {}; });
    if (!resposta.ok) throw new Error(mensagemErro(dados, resposta));
    U.aviso('Dados enviados para a nuvem.');
  }

  async function receber() {
    var accessToken = await token();
    if (!accessToken) throw new Error('Entra primeiro com a tua conta Supabase.');
    var resposta = await fetch('/api/estado', {
      headers: { 'Authorization': 'Bearer ' + accessToken }
    });
    var dados = await resposta.json().catch(function () { return {}; });
    if (!resposta.ok) throw new Error(mensagemErro(dados, resposta));
    if (!dados.dados) {
      U.aviso('Ainda não há dados na nuvem. Usa “Enviar” primeiro.');
      return;
    }
    D.guardar(dados.dados);
    U.aviso('Dados recebidos. A actualizar…');
    setTimeout(function () { location.reload(); }, 500);
  }

  async function sair() {
    var accessToken = sessao && sessao.accessToken;
    if (accessToken) {
      try {
        var c = await config();
        await fetch(c.url.replace(/\/$/, '') + '/auth/v1/logout', {
          method: 'POST',
          headers: cabecalhos(c)
        });
      } catch (erro) { /* sair localmente mesmo sem rede */ }
    }
    guardar(null);
    desenhar();
    U.aviso('Sessão terminada.');
  }

  function ligar(id, acao) {
    var botao = document.getElementById(id);
    if (!botao) return;
    botao.addEventListener('click', function () {
      Promise.resolve().then(acao).catch(function (erro) {
        U.aviso(erro.message || 'Não foi possível sincronizar.');
      });
    });
  }

  function desenhar() {
    var corpo = secao.querySelector('.sincronizacao-corpo');
    if (sessao && sessao.email) {
      corpo.innerHTML = '<div class="sincronizacao-estado">' + U.escapar(sessao.email) + '</div>' +
        '<div class="sincronizacao-acoes">' +
        '<button class="btn btn-pequeno" id="syncEnviar" type="button">Enviar</button>' +
        '<button class="btn btn-pequeno" id="syncReceber" type="button">Receber</button>' +
        '<button class="btn btn-pequeno" id="syncSair" type="button">Sair</button></div>';
      ligar('syncEnviar', enviar);
      ligar('syncReceber', receber);
      ligar('syncSair', sair);
      return;
    }
    corpo.innerHTML = '<input id="syncEmail" type="email" placeholder="Email" aria-label="Email" autocomplete="username">' +
      '<input id="syncSenha" type="password" placeholder="Palavra-passe" aria-label="Palavra-passe" autocomplete="current-password">' +
      '<button class="btn btn-pequeno" id="syncEntrar" type="button">Entrar</button>';
    ligar('syncEntrar', function () {
      var email = document.getElementById('syncEmail').value.trim();
      var senha = document.getElementById('syncSenha').value;
      if (!email || !senha) throw new Error('Preenche o email e a palavra-passe.');
      return entrar(email, senha).then(function () {
        desenhar();
        U.aviso('Sessão iniciada.');
      });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var lateral = document.querySelector('.barra-lateral');
    if (!lateral) return;
    /* No APK a origem também é http://localhost, mas não há API: não mostra o painel. */
    config().then(function () {
      secao = document.createElement('section');
      secao.className = 'sincronizacao';
      secao.innerHTML = '<div class="grupo-titulo">Sincronização</div><div class="sincronizacao-corpo"></div>';
      var rodape = lateral.querySelector('.lateral-rodape');
      if (rodape) lateral.insertBefore(secao, rodape);
      else lateral.appendChild(secao);
      desenhar();
    }).catch(function () { /* sem servidor: mantém a app 100% local */ });
  });
})();

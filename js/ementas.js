/* Gestão de receitas, plano semanal e integração com o calendário. */
(function () {
  'use strict';

  var U = AppUI;
  var D = AppDados;
  var dados;
  var estado = {
    aba: 'receitas',
    tipo: 'todos',
    termo: '',
    semana: U.inicioSemana(new Date())
  };

  function recarregar() { dados = D.carregar(); }

  function ementasFiltradas() {
    var termo = estado.termo.toLowerCase();
    return dados.ementas.filter(function (e) {
      if (estado.tipo !== 'todos' && e.tipo !== estado.tipo) return false;
      if (!termo) return true;
      return ((e.nome || '') + ' ' + (e.ingredientes || '') + ' ' + (e.preparacao || ''))
        .toLowerCase().includes(termo);
    });
  }

  /* ---------- Receitas ---------- */
  function renderTipos() {
    var html = '<button class="filtro' + (estado.tipo === 'todos' ? '' : ' inativo') +
      '" data-tipo="todos"><span class="quadrado" style="background:#5f6368"></span><span>Todas</span>' +
      '<span class="contador">' + dados.ementas.length + '</span></button>';
    html += D.TIPOS.map(function (t) {
      var total = dados.ementas.filter(function (e) { return e.tipo === t.id; }).length;
      return '<button class="filtro' + (estado.tipo === t.id ? '' : ' inativo') + '" data-tipo="' + t.id + '">' +
        '<span class="quadrado" style="background:' + t.cor + '"></span><span>' + t.nome + '</span>' +
        '<span class="contador">' + total + '</span></button>';
    }).join('');
    var lista = U.$('#listaTipos');
    lista.innerHTML = html;
    U.$$('.filtro', lista).forEach(function (botao) {
      botao.addEventListener('click', function () {
        estado.tipo = botao.dataset.tipo;
        renderTipos();
        renderChaves();
        renderCartoes();
      });
    });
  }

  function renderChaves() {
    var html = ['todos'].concat(D.TIPOS.map(function (t) { return t.id; })).map(function (id) {
      var nome = id === 'todos' ? 'Todas' : D.tipo(id).nome;
      return '<button class="chave' + (estado.tipo === id ? ' ativa' : '') + '" data-tipo="' + id + '">' +
        nome + '</button>';
    }).join('');
    var linha = U.$('#chavesTipo');
    linha.innerHTML = html;
    U.$$('.chave', linha).forEach(function (botao) {
      botao.addEventListener('click', function () { estado.tipo = botao.dataset.tipo; renderTipos(); renderChaves(); renderCartoes(); });
    });
  }

  function renderCartoes() {
    var lista = ementasFiltradas();
    if (!lista.length) {
      U.$('#cartoes').innerHTML = '<div class="vazio" style="grid-column:1/-1"><div class="grande">🍽️</div>' +
        'Ainda não há ementas aqui.<br><br><button class="btn btn-primario" id="vazioNova">Adicionar ementa</button></div>';
      U.$('#vazioNova').addEventListener('click', function () { formularioEmenta(); });
      return;
    }
    U.$('#cartoes').innerHTML = lista.map(function (e) {
      var tipo = D.tipo(e.tipo);
      return '<article class="cartao-ementa" style="border-top-color:' + tipo.cor + '">' +
        '<h3>' + U.escapar(e.nome) + '</h3><span class="etiqueta">' + tipo.nome + '</span>' +
        '<div class="meta">⏱ ' + U.escapar(e.tempo || 'sem tempo definido') + '</div>' +
        '<div class="ingredientes">' + U.escapar((e.ingredientes || 'Sem ingredientes registados.').slice(0, 180)) + '</div>' +
        '<div class="cartao-acoes">' +
        '<button class="btn btn-pequeno btn-primario" data-cal="' + e.id + '">Adicionar ao calendário</button>' +
        '<button class="btn btn-pequeno" data-edit="' + e.id + '">Editar</button>' +
        '<button class="btn btn-pequeno btn-perigo" data-apagar="' + e.id + '">Apagar</button>' +
        '</div></article>';
    }).join('');

    U.$$('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { formularioEmenta(b.dataset.edit); }); });
    U.$$('[data-cal]').forEach(function (b) { b.addEventListener('click', function () { formularioCalendario(b.dataset.cal); }); });
    U.$$('[data-apagar]').forEach(function (b) { b.addEventListener('click', function () {
      var e = dados.ementas.find(function (x) { return x.id === b.dataset.apagar; });
      if (!e || !confirm('Apagar a ementa "' + e.nome + '"?')) return;
      dados.ementas = dados.ementas.filter(function (x) { return x.id !== e.id; });
      Object.keys(dados.plano).forEach(function (data) {
        var p = dados.plano[data];
        if (p.almoco === e.id) p.almoco = '';
        if (p.jantar === e.id) p.jantar = '';
      });
      D.guardar(dados);
      renderTudo();
      U.aviso('Ementa apagada.');
    }); });
  }

  function opcoesTipos(selecionado) {
    return D.TIPOS.map(function (t) {
      return '<option value="' + t.id + '"' + (t.id === selecionado ? ' selected' : '') + '>' + t.nome + '</option>';
    }).join('');
  }

  function formularioEmenta(id) {
    var original = id ? dados.ementas.find(function (e) { return e.id === id; }) : null;
    if (id && !original) return;
    var e = original || { nome: '', tipo: 'almoco', tempo: '', ingredientes: '', preparacao: '' };
    var html = '<form id="formEmenta"><h2>' + (original ? 'Editar ementa' : 'Nova ementa') + '</h2>' +
      '<label for="emNome">Nome</label><input id="emNome" name="nome" type="text" required maxlength="100" value="' +
      U.escapar(e.nome) + '" placeholder="Ex.: Bacalhau à Braga">' +
      '<div class="linha"><div><label for="emTipo">Tipo</label><select id="emTipo" name="tipo">' +
      opcoesTipos(e.tipo) + '</select></div><div><label for="emTempo">Tempo</label><input id="emTempo" name="tempo" type="text" value="' +
      U.escapar(e.tempo || '') + '" placeholder="Ex.: 45 min"></div></div>' +
      '<label for="emIngredientes">Ingredientes (um por linha)</label><textarea id="emIngredientes" name="ingredientes" placeholder="Batatas\nCebola\nAzeite">' +
      U.escapar(e.ingredientes || '') + '</textarea>' +
      '<label for="emPreparacao">Preparação</label><textarea id="emPreparacao" name="preparacao" placeholder="Passos da receita…">' +
      U.escapar(e.preparacao || '') + '</textarea>' +
      '<div class="modal-acoes"><span class="espaco"></span>' +
      '<button type="button" class="btn" id="emCancelar">Cancelar</button>' +
      '<button type="submit" class="btn btn-primario">Guardar</button></div></form>';

    U.abrirModal(html, function (corpo) {
      corpo.querySelector('#emCancelar').addEventListener('click', U.fecharModal);
      corpo.querySelector('#formEmenta').addEventListener('submit', function (evento) {
        evento.preventDefault();
        var fd = new FormData(evento.target);
        var registo = {
          id: original ? original.id : D.novoId(),
          nome: String(fd.get('nome') || '').trim() || 'Sem nome',
          tipo: fd.get('tipo'),
          tempo: String(fd.get('tempo') || '').trim(),
          ingredientes: String(fd.get('ingredientes') || '').trim(),
          preparacao: String(fd.get('preparacao') || '').trim()
        };
        if (original) Object.assign(original, registo);
        else dados.ementas.push(registo);
        D.guardar(dados);
        if (estado.aba === 'plano') renderPlano();
        U.fecharModal();
        renderTudo();
        U.aviso(original ? 'Ementa actualizada.' : 'Ementa criada.');
      });
    });
  }

  function formularioCalendario(id) {
    var e = dados.ementas.find(function (x) { return x.id === id; });
    if (!e) return;
    var categoria = e.tipo === 'lanche' ? 'sobremesa' : (D.CATEGORIAS.some(function (c) { return c.id === e.tipo; }) ? e.tipo : 'outros');
    var html = '<form id="formCal"><h2>Adicionar ao calendário</h2>' +
      '<p style="color:var(--texto-secundario);margin:0 0 8px">' + U.escapar(e.nome) + '</p>' +
      '<label for="caData">Data</label><input id="caData" name="data" type="date" required value="' + U.hojeISO() + '">' +
      '<label for="caCategoria">Categoria</label><select id="caCategoria" name="categoria">' +
      D.CATEGORIAS.map(function (c) {
        return '<option value="' + c.id + '"' + (c.id === categoria ? ' selected' : '') + '>' + c.nome + '</option>';
      }).join('') + '</select>' +
      '<div class="modal-acoes"><span class="espaco"></span>' +
      '<button type="button" class="btn" id="caCancelar">Cancelar</button>' +
      '<button type="submit" class="btn btn-primario">Adicionar</button></div></form>';

    U.abrirModal(html, function (corpo) {
      corpo.querySelector('#caCancelar').addEventListener('click', U.fecharModal);
      corpo.querySelector('#formCal').addEventListener('submit', function (evento) {
        evento.preventDefault();
        var fd = new FormData(evento.target);
        dados.eventos.push({
          id: D.novoId(), titulo: e.nome, data: fd.get('data'), diaInteiro: true,
          inicio: '', fim: '', categoria: fd.get('categoria'), ementaId: e.id,
          notas: e.ingredientes || ''
        });
        D.guardar(dados);
        U.fecharModal();
        U.aviso('Ementa adicionada ao calendário.');
      });
    });
  }

  /* ---------- Plano semanal ---------- */
  function renderPlano() {
    var inicio = estado.semana;
    var fim = U.addDias(inicio, 6);
    U.$('#planoTitulo').textContent = U.dataCurta(U.paraISO(inicio)) + ' – ' + U.dataCurta(U.paraISO(fim)) +
      ' ' + fim.getFullYear();

    var opcoes = '<option value="">— escolher —</option>' + dados.ementas.map(function (e) {
      return '<option value="' + e.id + '">' + U.escapar(e.nome) + '</option>';
    }).join('');

    var html = '';
    for (var i = 0; i < 7; i++) {
      var d = U.addDias(inicio, i);
      var iso = U.paraISO(d);
      var plano = dados.plano[iso] || {};
      var hojeClasse = iso === U.hojeISO() ? ' hoje' : '';
      html += '<div class="plano-coluna' + hojeClasse + '"><h3>' + U.DIAS[i] + ' ' + d.getDate() + '</h3>' +
        '<label>☀ Almoço</label><select data-dia="' + iso + '" data-refeicao="almoco">' +
        opcoes.replace('value="' + (plano.almoco || '') + '"', 'value="' + (plano.almoco || '') + '" selected') + '</select>' +
        '<label>🌙 Jantar</label><select data-dia="' + iso + '" data-refeicao="jantar">' +
        opcoes.replace('value="' + (plano.jantar || '') + '"', 'value="' + (plano.jantar || '') + '" selected') + '</select></div>';
    }
    var grade = U.$('#planoGrade');
    grade.innerHTML = html;
    U.$$('select', grade).forEach(function (select) {
      select.addEventListener('change', function () {
        var iso = select.dataset.dia;
        var p = dados.plano[iso] || { almoco: '', jantar: '' };
        p[select.dataset.refeicao] = select.value;
        dados.plano[iso] = p;
        D.guardar(dados);
        if (p.sincronizado) sincronizar([iso]);
      });
    });
  }

  function sincronizar(dias) {
    dias.forEach(function (iso) {
      var p = dados.plano[iso];
      if (!p) return;
      dados.eventos = dados.eventos.filter(function (e) {
        return !(e.origem === 'plano' && e.data === iso);
      });
      ['almoco', 'jantar'].forEach(function (refeicao) {
        if (!p[refeicao]) return;
        var ementa = dados.ementas.find(function (x) { return x.id === p[refeicao]; });
        if (!ementa) return;
        dados.eventos.push({
          id: D.novoId(), titulo: ementa.nome, data: iso, diaInteiro: true,
          inicio: '', fim: '', categoria: refeicao, ementaId: ementa.id,
          notas: 'Plano semanal', origem: 'plano'
        });
      });
      p.sincronizado = true;
    });
    D.guardar(dados);
  }

  function sincronizarSemana() {
    var dias = [];
    for (var i = 0; i < 7; i++) dias.push(U.paraISO(U.addDias(estado.semana, i)));
    var total = dias.reduce(function (n, iso) {
      var p = dados.plano[iso];
      return n + (p ? (p.almoco ? 1 : 0) + (p.jantar ? 1 : 0) : 0);
    }, 0);
    dados.eventos = dados.eventos.filter(function (e) { return e.origem !== 'plano' || !dias.includes(e.data); });
    sincronizar(dias);
    renderPlano();
    U.aviso(total ? total + ' refeições sincronizadas no calendário.' : 'Semana sem refeições escolhidas.');
  }

  /* ---------- Arranque ---------- */
  function renderTudo() {
    renderTipos();
    renderChaves();
    if (estado.aba === 'receitas') renderCartoes();
    else renderPlano();
  }

  function trocarAba(aba) {
    estado.aba = aba;
    U.$('#abaReceitas').classList.toggle('ativa', aba === 'receitas');
    U.$('#abaPlano').classList.toggle('ativa', aba === 'plano');
    U.$('#painelReceitas').hidden = aba !== 'receitas';
    U.$('#painelPlano').hidden = aba !== 'plano';
    renderTudo();
  }

  function iniciar() {
    recarregar();
    U.iniciar({ aoPesquisar: function (termo) { estado.termo = termo; if (estado.aba === 'receitas') renderCartoes(); } });

    U.$('#btnNovaEmenta').addEventListener('click', function () { formularioEmenta(); });
    U.$('#abaReceitas').addEventListener('click', function () { trocarAba('receitas'); });
    U.$('#abaPlano').addEventListener('click', function () { trocarAba('plano'); });
    U.$('#planoAntes').addEventListener('click', function () { estado.semana = U.addDias(estado.semana, -7); renderPlano(); });
    U.$('#planoDepois').addEventListener('click', function () { estado.semana = U.addDias(estado.semana, 7); renderPlano(); });
    U.$('#btnSincronizar').addEventListener('click', sincronizarSemana);

    renderTudo();
  }

  iniciar();
})();

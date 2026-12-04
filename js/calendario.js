/* Calendário mensal / semanal / agenda, no estilo Google Calendar. */
(function () {
  'use strict';

  var U = AppUI;
  var D = AppDados;
  var hoje = new Date();
  var estado = {
    ano: hoje.getFullYear(),
    mes: hoje.getMonth(),
    selecionado: U.hojeISO(),
    vista: 'mes',
    termo: '',
    expandidos: {}
  };
  var dados;

  function recarregar() { dados = D.carregar(); }

  function visiveis() {
    var termo = estado.termo.toLowerCase();
    return dados.eventos.filter(function (evento) {
      if (!dados.categoriasVisiveis.includes(evento.categoria || 'outros')) return false;
      if (!termo) return true;
      return ((evento.titulo || '') + ' ' + (evento.notas || '')).toLowerCase().includes(termo);
    });
  }

  function eventosDia(iso) {
    return visiveis().filter(function (e) { return e.data === iso; }).sort(function (a, b) {
      if (a.diaInteiro !== b.diaInteiro) return a.diaInteiro ? -1 : 1;
      return String(a.inicio || '').localeCompare(String(b.inicio || ''));
    });
  }

  function irPara(iso) {
    estado.selecionado = iso;
    var d = U.deISO(iso);
    estado.ano = d.getFullYear();
    estado.mes = d.getMonth();
    renderizar();
  }

  /* ---------- Renderização ---------- */
  function renderizar() {
    renderCabecalho();
    renderMini();
    renderPainelDia();
    renderFiltros();
    renderVista();
  }

  function renderCabecalho() {
    var titulo = U.$('#tituloVista');
    if (estado.vista === 'semana') {
      var inicio = U.inicioSemana(U.deISO(estado.selecionado));
      titulo.textContent = U.dataCurta(U.paraISO(inicio)) + ' – ' +
        U.dataCurta(U.paraISO(U.addDias(inicio, 6))) + ' ' + inicio.getFullYear();
    } else if (estado.vista === 'agenda') {
      titulo.textContent = 'Próximos eventos';
    } else {
      titulo.textContent = U.MESES[estado.mes] + ' ' + estado.ano;
    }
    U.$('#gradeDias').style.display = estado.vista === 'agenda' ? 'none' : 'grid';
  }

  function renderDiasSemana() {
    var html = U.DIAS.map(function (dia) { return '<div>' + dia + '</div>'; }).join('');
    U.$('#gradeDias').innerHTML = html;
  }

  function renderMini() {
    U.$('#miniTitulo').textContent = U.MESES[estado.mes] + ' ' + estado.ano;
    var primeiro = new Date(estado.ano, estado.mes, 1);
    var inicio = U.addDias(primeiro, -primeiro.getDay());
    var letras = ['D', 'S', 'T', 'Q', 'Q', 'S', 'D'];
    var html = letras.map(function (l) { return '<div class="mini-dia-semana">' + l + '</div>'; }).join('');
    var porDia = {};
    visiveis().forEach(function (e) { (porDia[e.data] = porDia[e.data] || []).push(e); });
    for (var i = 0; i < 42; i++) {
      var d = U.addDias(inicio, i);
      var iso = U.paraISO(d);
      var classes = ['mini-dia'];
      if (d.getMonth() !== estado.mes) classes.push('fora-mes');
      if (iso === U.hojeISO()) classes.push('hoje');
      if (iso === estado.selecionado) classes.push('selecionado');
      var doDia = porDia[iso] || [];
      var pontos = doDia.slice(0, 3).map(function (e) {
        return '<i style="background:' + U.escapar(D.categoria(e.categoria).cor) + '"></i>';
      }).join('');
      var titulo = U.dataLonga(iso) + (doDia.length ? ' — ' + doDia.length + ' evento(s)' : '');
      html += '<button class="' + classes.join(' ') + '" data-iso="' + iso + '" title="' +
        U.escapar(titulo) + '"><span class="mini-numero">' + d.getDate() + '</span>' +
        (pontos ? '<span class="mini-pontos">' + pontos + '</span>' : '') + '</button>';
    }
    var grade = U.$('#miniGrade');
    grade.innerHTML = html;
    U.$$('.mini-dia', grade).forEach(function (botao) {
      botao.addEventListener('click', function () { irPara(botao.dataset.iso); });
    });
  }

  /* Painel lateral do dia selecionado (adição rápida e apagar em 1 clique). */
  function renderPainelDia() {
    var titulo = U.$('#diaTitulo');
    var lista = U.$('#diaLista');
    if (!titulo || !lista) return;
    titulo.textContent = U.dataLonga(estado.selecionado);
    var evs = eventosDia(estado.selecionado);
    if (!evs.length) {
      lista.innerHTML = '<p class="painel-vazio">Sem eventos neste dia.</p>';
      return;
    }
    lista.innerHTML = evs.map(function (e) {
      var cat = D.categoria(e.categoria);
      var nome = U.escapar(e.titulo || 'Sem título');
      return '<div class="item-dia">' +
        '<button class="item-dia-nome" data-id="' + e.id + '" title="Editar evento">' +
        '<span class="item-dia-ponto" style="background:' + U.escapar(cat.cor) + '"></span>' +
        '<span class="item-dia-texto"><strong>' + nome + '</strong><small>' +
        U.escapar(U.horaEvento(e)) + ' · ' + U.escapar(cat.nome) + '</small></span></button>' +
        '<button class="btn-apagar" data-apagar="' + e.id + '" title="Apagar evento" aria-label="Apagar ' +
        nome + '">🗑</button></div>';
    }).join('');
  }

  function renderFiltros() {
    var html = D.CATEGORIAS.map(function (cat) {
      var ativo = dados.categoriasVisiveis.includes(cat.id);
      var total = dados.eventos.filter(function (e) { return (e.categoria || 'outros') === cat.id; }).length;
      return '<button class="filtro' + (ativo ? '' : ' inativo') + '" data-cat="' + cat.id + '">' +
        '<span class="quadrado" style="background:' + cat.cor + '"></span>' +
        '<span>' + cat.nome + '</span><span class="contador">' + total + '</span></button>';
    }).join('');
    var lista = U.$('#listaFiltros');
    lista.innerHTML = html;
    U.$$('.filtro', lista).forEach(function (botao) {
      botao.addEventListener('click', function () {
        var cat = botao.dataset.cat;
        var pos = dados.categoriasVisiveis.indexOf(cat);
        if (pos >= 0) dados.categoriasVisiveis.splice(pos, 1);
        else dados.categoriasVisiveis.push(cat);
        D.guardar(dados);
        renderizar();
      });
    });
  }

  function chip(evento) {
    var cor = D.categoria(evento.categoria).cor;
    var hora = evento.diaInteiro ? '' : '<span class="hora">' + U.escapar(evento.inicio || '') + '</span>';
    return '<button class="chip-evento' + (evento.diaInteiro ? ' dia-inteiro' : '') +
      '" data-id="' + evento.id + '" style="background:' + cor + '22;border-left:3px solid ' + cor + '">' +
      '<span class="titulo">' + U.escapar(evento.titulo || 'Sem título') + '</span>' + hora + '</button>';
  }

  function renderMes() {
    var primeiro = new Date(estado.ano, estado.mes, 1);
    var inicio = U.addDias(primeiro, -((primeiro.getDay() + 6) % 7));
    var html = '';
    for (var i = 0; i < 42; i++) {
      var d = U.addDias(inicio, i);
      var iso = U.paraISO(d);
      var evs = eventosDia(iso);
      var classes = ['celula-dia'];
      if (d.getMonth() !== estado.mes) classes.push('fora-mes');
      if (iso === U.hojeISO()) classes.push('hoje');
      var limite = estado.expandidos[iso] ? evs.length : 3;
      var conteudo = evs.slice(0, limite).map(chip).join('');
      if (evs.length > 3 && !estado.expandidos[iso]) {
        conteudo += '<button class="mais-eventos" data-mais="' + iso + '">+' + (evs.length - 3) + ' mais</button>';
      }
      html += '<div class="' + classes.join(' ') + '" data-iso="' + iso + '">' +
        '<div class="numero-dia">' + d.getDate() + '</div><div class="lista-eventos">' + conteudo + '</div></div>';
    }
    U.$('#conteudoVista').innerHTML = '<div class="grade">' + html + '</div>';
  }

  function renderSemana() {
    var inicio = U.inicioSemana(U.deISO(estado.selecionado));
    var html = '<div class="grade">';
    for (var i = 0; i < 7; i++) {
      var d = U.addDias(inicio, i);
      var iso = U.paraISO(d);
      var evs = eventosDia(iso);
      var hojeClasse = iso === U.hojeISO() ? ' hoje' : '';
      html += '<div class="coluna-dia' + hojeClasse + '">' +
        '<div class="coluna-cabecalho' + hojeClasse + '"><span class="dia">' + U.DIAS[i] +
        '</span><span class="numero">' + d.getDate() + '</span></div>' +
        '<div class="lista-eventos">' + evs.map(function (e) {
          var cor = D.categoria(e.categoria).cor;
          return '<button class="cartao-evento" data-id="' + e.id + '" style="border-left-color:' + cor + '">' +
            '<strong>' + U.escapar(e.titulo || 'Sem título') + '</strong><span>' +
            U.escapar(U.horaEvento(e)) + '</span></button>';
        }).join('') + '</div>' +
        '<button class="btn-add-dia" data-novo="' + iso + '">+ Adicionar</button></div>';
    }
    U.$('#conteudoVista').innerHTML = html + '</div>';
  }

  function renderAgenda() {
    var limite = U.paraISO(U.addDias(new Date(), 120));
    var evs = visiveis().filter(function (e) { return e.data >= U.hojeISO() && e.data <= limite; })
      .sort(function (a, b) { return a.data.localeCompare(b.data) ||
        String(a.inicio || '').localeCompare(String(b.inicio || '')); });
    if (!evs.length) {
      U.$('#conteudoVista').innerHTML = '<div class="vazio"><div class="grande">📅</div>' +
        'Não há eventos marcados.<br><br><button class="btn btn-primario" id="vazioNovo">Criar evento</button></div>';
      U.$('#vazioNovo').addEventListener('click', function () { formularioEvento(U.hojeISO()); });
      return;
    }
    var html = '<div class="agenda-lista">';
    var diaAtual = '';
    evs.forEach(function (e) {
      if (e.data !== diaAtual) {
        diaAtual = e.data;
        html += '<div class="agenda-dia"><div class="agenda-data"><span class="num">' +
          U.deISO(e.data).getDate() + '</span><span>' + U.MESES[U.deISO(e.data).getMonth()] +
          '</span></div>';
      }
      var cor = D.categoria(e.categoria).cor;
      html += '<div class="agenda-linha" data-id="' + e.id + '"><span class="faixa" style="background:' +
        cor + '"></span><span class="hora">' + U.escapar(U.horaEvento(e)) + '</span>' +
        '<span class="nome">' + U.escapar(e.titulo || 'Sem título') + '</span></div>';
      if (e === evs[evs.length - 1] || evs[evs.indexOf(e) + 1].data !== diaAtual) html += '</div>';
    });
    U.$('#conteudoVista').innerHTML = html + '</div>';
  }

  function renderVista() {
    if (estado.vista === 'semana') renderSemana();
    else if (estado.vista === 'agenda') renderAgenda();
    else renderMes();

    U.$$('[data-id]', U.$('#conteudoVista')).forEach(function (el) {
      el.addEventListener('click', function (evento) {
        evento.stopPropagation();
        formularioEvento(null, el.dataset.id);
      });
    });
    U.$$('[data-iso]', U.$('#conteudoVista')).forEach(function (celula) {
      celula.addEventListener('click', function () { formularioEvento(celula.dataset.iso); });
    });
    U.$$('[data-novo]', U.$('#conteudoVista')).forEach(function (botao) {
      botao.addEventListener('click', function (evento) {
        evento.stopPropagation();
        formularioEvento(botao.dataset.novo);
      });
    });
    U.$$('[data-mais]', U.$('#conteudoVista')).forEach(function (botao) {
      botao.addEventListener('click', function (evento) {
        evento.stopPropagation();
        estado.expandidos[botao.dataset.mais] = true;
        renderMes();
      });
    });
  }

  /* ---------- Formulário de evento ---------- */
  function apagarEvento(id) {
    if (!confirm('Apagar este evento?')) return false;
    dados.eventos = dados.eventos.filter(function (e) { return e.id !== id; });
    Object.keys(dados.plano).forEach(function (data) {
      if (dados.plano[data] && dados.plano[data].eventoId === id) delete dados.plano[data].eventoId;
    });
    D.guardar(dados);
    renderizar();
    U.aviso('Evento apagado.');
    return true;
  }

  function opcoesCategorias(selecionada) {
    return D.CATEGORIAS.map(function (c) {
      return '<option value="' + c.id + '"' + (c.id === selecionada ? ' selected' : '') + '>' + c.nome + '</option>';
    }).join('');
  }

  function opcoesEmentas(selecionada) {
    var opcoes = '<option value="">Nenhuma</option>';
    opcoes += dados.ementas.map(function (e) {
      return '<option value="' + e.id + '"' + (e.id === selecionada ? ' selected' : '') + '>' +
        U.escapar(e.nome) + '</option>';
    }).join('');
    return opcoes;
  }

  function formularioEvento(iso, id) {
    var original = id ? dados.eventos.find(function (e) { return e.id === id; }) : null;
    if (id && !original) return;
    var ev = original || {
      titulo: '', data: iso || estado.selecionado, inicio: '12:00', fim: '13:00',
      diaInteiro: true, categoria: 'almoco', notas: '', ementaId: ''
    };
    var html = '<form id="formEvento"><h2>' + (original ? 'Editar evento' : 'Novo evento') + '</h2>' +
      '<label for="evTitulo">Título</label><input id="evTitulo" name="titulo" type="text" required maxlength="100" value="' +
      U.escapar(ev.titulo) + '" placeholder="Ex.: Almoço de domingo">' +
      '<div class="linha"><div><label for="evData">Data</label><input id="evData" name="data" type="date" required value="' +
      U.escapar(ev.data) + '"></div><div class="opcao"><input id="evTodo" name="diaInteiro" type="checkbox"' +
      (ev.diaInteiro ? ' checked' : '') + '><label for="evTodo" style="margin:0">Todo o dia</label></div></div>' +
      '<div class="linha" id="evHoras" style="display:' + (ev.diaInteiro ? 'none' : 'flex') + '">' +
      '<div><label for="evInicio">Início</label><input id="evInicio" name="inicio" type="time" value="' +
      U.escapar(ev.inicio || '12:00') + '"></div><div><label for="evFim">Fim</label><input id="evFim" name="fim" type="time" value="' +
      U.escapar(ev.fim || '13:00') + '"></div></div>' +
      '<label for="evCategoria">Categoria</label><select id="evCategoria" name="categoria">' +
      opcoesCategorias(ev.categoria) + '</select>' +
      '<label for="evEmenta">Ementa</label><select id="evEmenta" name="ementaId">' +
      opcoesEmentas(ev.ementaId) + '</select>' +
      '<label for="evNotas">Notas</label><textarea id="evNotas" name="notas" placeholder="Ingredientes, convidados, observações…">' +
      U.escapar(ev.notas || '') + '</textarea>' +
      '<div class="modal-acoes">' +
      (original ? '<button type="button" class="btn btn-perigo" id="evApagar">Apagar</button>' : '') +
      '<span class="espaco"></span><button type="button" class="btn" id="evCancelar">Cancelar</button>' +
      '<button type="submit" class="btn btn-primario">Guardar</button></div></form>';

    U.abrirModal(html, function (corpo) {
      var form = corpo.querySelector('#formEvento');
      var todo = corpo.querySelector('#evTodo');
      var horas = corpo.querySelector('#evHoras');
      var ementa = corpo.querySelector('#evEmenta');
      var titulo = corpo.querySelector('#evTitulo');
      todo.addEventListener('change', function () { horas.style.display = todo.checked ? 'none' : 'flex'; });
      ementa.addEventListener('change', function () {
        if (ementa.value && (!titulo.value || titulo.value === ev.titulo)) {
          titulo.value = ementa.options[ementa.selectedIndex].text;
        }
      });
      corpo.querySelector('#evCancelar').addEventListener('click', U.fecharModal);
      var apagar = corpo.querySelector('#evApagar');
      if (apagar) apagar.addEventListener('click', function () {
        if (apagarEvento(original.id)) U.fecharModal();
      });
      form.addEventListener('submit', function (evento) {
        evento.preventDefault();
        var fd = new FormData(form);
        var registo = {
          id: original ? original.id : D.novoId(),
          titulo: String(fd.get('titulo') || '').trim() || 'Sem título',
          data: fd.get('data'),
          diaInteiro: todo.checked,
          inicio: todo.checked ? '' : (fd.get('inicio') || '12:00'),
          fim: todo.checked ? '' : (fd.get('fim') || ''),
          categoria: fd.get('categoria'),
          ementaId: fd.get('ementaId') || '',
          notas: String(fd.get('notas') || '').trim()
        };
        if (original) Object.assign(original, registo);
        else dados.eventos.push(registo);
        D.guardar(dados);
        irPara(registo.data);
        U.fecharModal();
        U.aviso(original ? 'Evento actualizado.' : 'Evento criado.');
      });
    });
  }

  /* ---------- Navegação e arranque ---------- */
  function mover(delta) {
    if (estado.vista === 'semana') {
      irPara(U.paraISO(U.addDias(U.deISO(estado.selecionado), delta * 7)));
    } else if (estado.vista === 'agenda') {
      irPara(U.paraISO(U.addDias(U.deISO(estado.selecionado), delta * 30)));
    } else {
      var d = new Date(estado.ano, estado.mes + delta, 1);
      estado.ano = d.getFullYear();
      estado.mes = d.getMonth();
      estado.selecionado = U.paraISO(new Date(estado.ano, estado.mes, Math.min(U.deISO(estado.selecionado).getDate(), U.diasNoMes(estado.ano, estado.mes))));
      renderizar();
    }
  }

  function iniciar() {
    recarregar();
    renderDiasSemana();
    U.iniciar({ aoPesquisar: function (termo) { estado.termo = termo; renderizar(); } });

    var params = new URLSearchParams(location.search);
    var dataParam = params.get('data');
    if (dataParam && /^\d{4}-\d{2}-\d{2}$/.test(dataParam)) irPara(dataParam);

    var listaDia = U.$('#diaLista');
    if (listaDia) {
      listaDia.addEventListener('click', function (evento) {
        var botaoApagar = evento.target.closest('[data-apagar]');
        if (botaoApagar) { apagarEvento(botaoApagar.dataset.apagar); return; }
        var botaoEditar = evento.target.closest('[data-id]');
        if (botaoEditar) formularioEvento(null, botaoEditar.dataset.id);
      });
      U.$('#diaForm').addEventListener('submit', function (evento) {
        evento.preventDefault();
        var campo = U.$('#diaNovaTitulo');
        var titulo = campo.value.trim();
        if (!titulo) return;
        dados.eventos.push({
          id: D.novoId(), titulo: titulo, data: estado.selecionado,
          diaInteiro: true, inicio: '', fim: '', categoria: 'outros',
          ementaId: '', notas: ''
        });
        D.guardar(dados);
        campo.value = '';
        irPara(estado.selecionado);
        U.aviso('Evento adicionado. Clica nele para definir hora e categoria.');
      });
      U.$('#diaAntes').addEventListener('click', function () {
        irPara(U.paraISO(U.addDias(U.deISO(estado.selecionado), -1)));
      });
      U.$('#diaDepois').addEventListener('click', function () {
        irPara(U.paraISO(U.addDias(U.deISO(estado.selecionado), 1)));
      });
    }

    U.$('#btnNovoEvento').addEventListener('click', function () { formularioEvento(estado.selecionado); });
    U.$('#btnAntes').addEventListener('click', function () { mover(-1); });
    U.$('#btnDepois').addEventListener('click', function () { mover(1); });
    U.$('#miniAntes').addEventListener('click', function () { mover(-1); });
    U.$('#miniDepois').addEventListener('click', function () { mover(1); });
    U.$('#btnHoje').addEventListener('click', function () { irPara(U.hojeISO()); });
    U.$('#seletorVista').addEventListener('change', function (e) { estado.vista = e.target.value; renderizar(); });

    renderizar();
    if (params.get('novo') === '1') formularioEvento(dataParam || U.hojeISO());
  }

  iniciar();
})();

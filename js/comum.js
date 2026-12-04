/* Utilitários e comportamento comum às duas páginas. */
(function (global) {
  'use strict';

  var DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  var MESES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  function $(seletor, raiz) { return (raiz || document).querySelector(seletor); }
  function $$(seletor, raiz) {
    return Array.prototype.slice.call((raiz || document).querySelectorAll(seletor));
  }

  function escapar(valor) {
    return String(valor == null ? '' : valor)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function dois(n) { return String(n).padStart(2, '0'); }

  function paraISO(data) {
    return data.getFullYear() + '-' + dois(data.getMonth() + 1) + '-' + dois(data.getDate());
  }

  function deISO(iso) {
    var partes = String(iso || '').split('-').map(Number);
    return new Date(partes[0], (partes[1] || 1) - 1, partes[2] || 1);
  }

  function hojeISO() { return paraISO(new Date()); }

  function addDias(data, quantos) {
    var copia = new Date(data.getTime());
    copia.setDate(copia.getDate() + quantos);
    return copia;
  }

  function inicioSemana(data) {
    var copia = new Date(data.getFullYear(), data.getMonth(), data.getDate());
    copia.setDate(copia.getDate() - ((copia.getDay() + 6) % 7));
    return copia;
  }

  function diasNoMes(ano, mes) { return new Date(ano, mes + 1, 0).getDate(); }

  function dataCurta(iso) {
    var d = deISO(iso);
    return d.getDate() + ' ' + MESES[d.getMonth()].slice(0, 3);
  }

  function dataLonga(iso) {
    var d = deISO(iso);
    return d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }

  function horaEvento(evento) {
    if (evento.diaInteiro) return 'Todo o dia';
    if (evento.inicio && evento.fim) return evento.inicio + ' – ' + evento.fim;
    return evento.inicio || 'Todo o dia';
  }

  var temporizadorAviso;
  function aviso(mensagem) {
    var el = $('#aviso');
    if (!el) return;
    el.textContent = mensagem;
    el.classList.add('mostrar');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(function () { el.classList.remove('mostrar'); }, 2600);
  }

  function aplicarTema(tema) {
    document.documentElement.setAttribute('data-tema', tema === 'escuro' ? 'escuro' : 'claro');
    var botao = $('#btnTema');
    if (botao) botao.textContent = tema === 'escuro' ? '☀️' : '🌙';
  }

  function alternarTema() {
    var dados = AppDados.carregar();
    dados.preferencias.tema = dados.preferencias.tema === 'escuro' ? 'claro' : 'escuro';
    AppDados.guardar(dados);
    aplicarTema(dados.preferencias.tema);
  }

  function abrirModal(html, aoAbrir) {
    var fundo = $('#fundoModal');
    var corpo = $('#modalCorpo');
    if (!fundo || !corpo) return;
    corpo.innerHTML = html;
    fundo.hidden = false;
    if (typeof aoAbrir === 'function') aoAbrir(corpo);
    var primeiro = corpo.querySelector('input, select, textarea, button');
    if (primeiro) primeiro.focus();
  }

  function fecharModal() {
    var fundo = $('#fundoModal');
    if (fundo) fundo.hidden = true;
  }

  function iniciar(opcoes) {
    opcoes = opcoes || {};
    var raiz = opcoes.raiz || document;
    var dados = AppDados.carregar();
    aplicarTema(dados.preferencias.tema);

    var botaoTema = $('#btnTema', raiz);
    if (botaoTema) botaoTema.addEventListener('click', alternarTema);

    var botaoMenu = $('#btnMenu', raiz);
    var lateral = $('#lateral', raiz);
    if (botaoMenu && lateral) {
      botaoMenu.addEventListener('click', function () { lateral.classList.toggle('aberta'); });
      document.addEventListener('click', function (evento) {
        if (!lateral.contains(evento.target) && evento.target !== botaoMenu &&
            !botaoMenu.contains(evento.target)) lateral.classList.remove('aberta');
      });
    }

    var pesquisa = $('#pesquisa', raiz);
    if (pesquisa && typeof opcoes.aoPesquisar === 'function') {
      pesquisa.addEventListener('input', function () { opcoes.aoPesquisar(pesquisa.value.trim()); });
    }

    var fundo = $('#fundoModal', raiz) || $('#fundoModal');
    if (fundo) {
      fundo.addEventListener('click', function (evento) {
        if (evento.target === fundo) fecharModal();
      });
    }
    document.addEventListener('keydown', function (evento) {
      if (evento.key === 'Escape') {
        fecharModal();
        if (lateral) lateral.classList.remove('aberta');
      }
    });

    var btnExportar = $('#btnExportar', raiz);
    if (btnExportar) btnExportar.addEventListener('click', function () {
      AppDados.exportar();
      aviso('Dados exportados.');
    });

    var btnImportar = $('#btnImportar', raiz);
    var entradaImportar = $('#entradaImportar', raiz);
    if (btnImportar && entradaImportar) {
      btnImportar.addEventListener('click', function () { entradaImportar.click(); });
      entradaImportar.addEventListener('change', function () {
        var ficheiro = entradaImportar.files && entradaImportar.files[0];
        if (!ficheiro) return;
        var leitor = new FileReader();
        leitor.onload = function () {
          try {
            AppDados.importar(leitor.result);
            aviso('Dados importados. A actualizar…');
            setTimeout(function () { location.reload(); }, 500);
          } catch (erro) {
            aviso('Não foi possível importar o ficheiro.');
          }
        };
        leitor.readAsText(ficheiro);
        entradaImportar.value = '';
      });
    }
  }

  global.AppUI = {
    DIAS: DIAS,
    MESES: MESES,
    $: $,
    $$: $$,
    escapar: escapar,
    paraISO: paraISO,
    deISO: deISO,
    hojeISO: hojeISO,
    addDias: addDias,
    inicioSemana: inicioSemana,
    diasNoMes: diasNoMes,
    dataCurta: dataCurta,
    dataLonga: dataLonga,
    horaEvento: horaEvento,
    aviso: aviso,
    aplicarTema: aplicarTema,
    abrirModal: abrirModal,
    fecharModal: fecharModal,
    iniciar: iniciar
  };
})(window);

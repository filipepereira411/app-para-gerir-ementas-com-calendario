/* Armazenamento partilhado entre ementas.html e calendario.html.
   Funciona com file:// e dentro do WebView do APK. */
(function (global) {
  'use strict';

  var CHAVE = 'gestao-ementas-v1';

  var CATEGORIAS = [
    { id: 'almoco', nome: 'Almoço', cor: '#1a73e8' },
    { id: 'jantar', nome: 'Jantar', cor: '#188038' },
    { id: 'sobremesa', nome: 'Sobremesa', cor: '#f9ab00' },
    { id: 'compras', nome: 'Compras', cor: '#e37400' },
    { id: 'outros', nome: 'Outros', cor: '#9334e6' }
  ];

  var TIPOS = [
    { id: 'almoco', nome: 'Almoço', cor: '#1a73e8' },
    { id: 'jantar', nome: 'Jantar', cor: '#188038' },
    { id: 'sobremesa', nome: 'Sobremesa', cor: '#f9ab00' },
    { id: 'lanche', nome: 'Lanche', cor: '#d93025' }
  ];

  function estadoPadrao() {
    return {
      versao: 1,
      ementas: [],
      eventos: [],
      plano: {},
      preferencias: { tema: 'claro' },
      categoriasVisiveis: CATEGORIAS.map(function (c) { return c.id; })
    };
  }

  function carregar() {
    var base = estadoPadrao();
    try {
      var bruto = global.localStorage.getItem(CHAVE);
      if (!bruto) return base;
      var dados = JSON.parse(bruto);
      if (!dados || typeof dados !== 'object') return base;
      return {
        versao: 1,
        ementas: Array.isArray(dados.ementas) ? dados.ementas : [],
        eventos: Array.isArray(dados.eventos) ? dados.eventos : [],
        plano: dados.plano && typeof dados.plano === 'object' ? dados.plano : {},
        preferencias: Object.assign(base.preferencias, dados.preferencias || {}),
        categoriasVisiveis: Array.isArray(dados.categoriasVisiveis)
          ? dados.categoriasVisiveis : base.categoriasVisiveis
      };
    } catch (erro) {
      console.warn('Não foi possível ler os dados guardados:', erro);
      return base;
    }
  }

  function guardar(dados) {
    try {
      global.localStorage.setItem(CHAVE, JSON.stringify(dados));
      return true;
    } catch (erro) {
      console.warn('Não foi possível guardar os dados:', erro);
      return false;
    }
  }

  function novoId() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function categoria(id) {
    return CATEGORIAS.find(function (c) { return c.id === id; }) ||
      { id: 'outros', nome: 'Outros', cor: '#5f6368' };
  }

  function tipo(id) {
    return TIPOS.find(function (t) { return t.id === id; }) ||
      { id: 'outros', nome: 'Outros', cor: '#5f6368' };
  }

  function exportar() {
    var dados = carregar();
    var blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'ementas-calendario-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function importar(texto) {
    var dados = JSON.parse(texto);
    if (!dados || !Array.isArray(dados.ementas) || !Array.isArray(dados.eventos)) {
      throw new Error('Ficheiro inválido');
    }
    guardar(Object.assign(estadoPadrao(), dados));
    return true;
  }

  global.AppDados = {
    CHAVE: CHAVE,
    CATEGORIAS: CATEGORIAS,
    TIPOS: TIPOS,
    carregar: carregar,
    guardar: guardar,
    novoId: novoId,
    categoria: categoria,
    tipo: tipo,
    exportar: exportar,
    importar: importar
  };
})(window);

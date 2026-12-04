/* Gera tudojunto.html: uma única página com ementas + calendário, sem ficheiros externos. */
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');

function corpo(ficheiro) {
  const html = ler(ficheiro);
  return html.match(/<body>([\s\S]*?)<\/body>/i)[1]
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
}

const css = ler('css/estilo.css');
const jsBase = ['js/armazenamento.js', 'js/comum.js'].map(ler).join('\n');
let jsEmentas = ler('js/ementas.js');
let jsCalendario = ler('js/calendario.js');

let corpoEmentas = corpo('ementas.html');
let corpoCalendario = corpo('calendario.html');

// Elementos partilhados (modal e aviso) ficam só na página de ementas.
corpoCalendario = corpoCalendario.split('\n')
  .filter(linha => !linha.includes('id="fundoModal"') && !linha.includes('id="aviso"'))
  .join('\n');

// Navegação interna em vez de links para ficheiros.
function navegar(html) {
  return html
    .replace(/href="ementas\.html"/g, 'href="#" data-ir="ementas"')
    .replace(/href="calendario\.html"/g, 'href="#" data-ir="calendario"');
}
corpoEmentas = navegar(corpoEmentas);
corpoCalendario = navegar(corpoCalendario);

// Namespace da página do calendário para evitar IDs duplicados.
const idsCalendario = Array.from(new Set(
  Array.from(corpoCalendario.matchAll(/id="([^"]+)"/g), m => m[1])
));
corpoCalendario = corpoCalendario
  .replace(/id="([^"]+)"/g, (_, id) => `id="cal-${id}"`)
  .replace(/for="([^"]+)"/g, (_, id) => `for="cal-${id}"`);

if (idsCalendario.length) {
  const alternativa = idsCalendario.join('|');
  const re = new RegExp("(['\"])#(?:" + alternativa + ")\\1", 'g');
  jsCalendario = jsCalendario.replace(re, (todo) => todo.replace('#', '#cal-'));
}

// Cada página usa o seu próprio raiz de DOM.
jsEmentas = jsEmentas.replace(
  'U.iniciar({ aoPesquisar:',
  "U.iniciar({ raiz: document.getElementById('app-ementas'), aoPesquisar:"
);
jsCalendario = jsCalendario.replace(
  'U.iniciar({ aoPesquisar:',
  "U.iniciar({ raiz: document.getElementById('app-calendario'), aoPesquisar:"
);

const extraCss = `
[hidden] { display: none !important; }
.pagina { height: 100vh; }
`;

const navScript = `
<script>
document.addEventListener('click', function (evento) {
  var botao = evento.target.closest('[data-ir]');
  if (!botao) return;
  evento.preventDefault();
  var destino = botao.getAttribute('data-ir') === 'calendario' ? 'app-calendario' : 'app-ementas';
  ['app-ementas', 'app-calendario'].forEach(function (id) {
    document.getElementById(id).hidden = id !== destino;
  });
  document.querySelectorAll('[data-ir]').forEach(function (b) {
    b.classList.toggle('ativo', b.getAttribute('data-ir') === (destino === 'app-calendario' ? 'calendario' : 'ementas'));
  });
  document.title = (destino === 'app-calendario' ? 'Calendário' : 'Ementas') + ' — Gestor de Ementas';
});
</script>`;

const html = `<!DOCTYPE html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#1a73e8">
  <title>Gestor de Ementas</title>
  <style>${css}\n${extraCss}</style>
</head>
<body>
  <div class="pagina" id="app-ementas">${corpoEmentas}</div>
  <div class="pagina" id="app-calendario" hidden>${corpoCalendario}</div>
  <script>${jsBase}</script>
  <script>${jsEmentas}</script>
  <script>${jsCalendario}</script>
  ${navScript}
</body>
</html>
`;

for (const nome of ['tudojunto.html', 'app-para-gerir-ementas-com-calendario.html']) {
  fs.writeFileSync(path.join(raiz, nome), html);
  console.log('Gerado:', nome, html.length, 'bytes');
}

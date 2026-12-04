/* Copia os ficheiros HTML/CSS/JS para www/, usado pelo Capacitor. */
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '..');
const destino = path.join(raiz, 'www');
const ficheiros = [
  'index.html', 'ementas.html', 'calendario.html',
  'manifest.webmanifest', 'icon.svg'
];
const pastas = ['css', 'js'];

fs.mkdirSync(destino, { recursive: true });

for (const ficheiro of ficheiros) {
  const origem = path.join(raiz, ficheiro);
  if (!fs.existsSync(origem)) throw new Error('Ficheiro em falta: ' + ficheiro);
  fs.copyFileSync(origem, path.join(destino, ficheiro));
}

for (const pasta of pastas) {
  fs.cpSync(path.join(raiz, pasta), path.join(destino, pasta), { recursive: true });
}

console.log('www/ actualizado.');

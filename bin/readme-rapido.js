#!/usr/bin/env node
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { generarReadme } from '../src/readme.js';

const AYUDA = `Uso: readme-rapido [carpeta] [--escribir] [--forzar]

  carpeta     por defecto, la actual
  --escribir  guarda README.md (si no, solo lo muestra)
  --forzar    con --escribir, sobrescribe un README.md existente`;

function salir(mensaje) {
  console.error(`Error: ${mensaje}`);
  process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(AYUDA);
  process.exit(0);
}
const mala = args.find((a) => a.startsWith('-') && !['--escribir', '--forzar'].includes(a));
if (mala) salir(`opción desconocida: ${mala}. Usa --help.`);
const rutas = args.filter((a) => !a.startsWith('-'));
if (rutas.length > 1) salir('indica una sola carpeta.');

const dir = resolve(rutas[0] || '.');
const leer = (archivo) => {
  try {
    return readFileSync(join(dir, archivo), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return null;
    salir(`no se puede leer ${archivo} (${e.code}).`);
  }
};

let entradas;
try {
  entradas = readdirSync(dir, { withFileTypes: true });
} catch {
  salir(`no se puede abrir la carpeta: ${rutas[0] || '.'}`);
}
const archivos = entradas.map((e) => e.name + (e.isDirectory() ? '/' : ''));

let pkg = null;
const crudo = leer('package.json');
if (crudo !== null) {
  try {
    pkg = JSON.parse(crudo);
  } catch {
    salir('package.json no es JSON válido.');
  }
  if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) salir('package.json no contiene un objeto.');
} else {
  console.error('Aviso: no hay package.json; el README tendrá solo título, estructura y huecos.');
}

const readme = generarReadme({ carpeta: basename(dir), pkg, archivos, gitConfig: leer('.git/config') });

if (!args.includes('--escribir')) {
  process.stdout.write(readme);
} else {
  // Cualquier variante (readme.md, Readme.md) cuenta como README existente.
  const existente = archivos.find((a) => a.toLowerCase() === 'readme.md');
  const forzar = args.includes('--forzar');
  if (existente && !forzar) salir(`ya existe ${existente}. Usa --forzar para sobrescribirlo.`);
  try {
    writeFileSync(join(dir, existente || 'README.md'), readme, { flag: forzar ? 'w' : 'wx' });
  } catch (e) {
    salir(`no se puede escribir README.md (${e.code}).`);
  }
  console.log(`${existente || 'README.md'} guardado. Revisa los TODO.`);
}

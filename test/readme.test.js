import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generarReadme, repoGithub, origenGit } from '../src/readme.js';

const BIN = fileURLToPath(new URL('../bin/readme-rapido.js', import.meta.url));
const carpetaTemporal = () => mkdtempSync(join(tmpdir(), 'rr-'));

test('caso normal: CLI con repo, scripts y licencia', () => {
  const md = generarReadme({
    carpeta: 'x',
    pkg: { name: 'demo', description: 'Hace algo.', bin: './bin/demo.js', engines: { node: '>=18' }, scripts: { test: 'node --test', build: 'secreto=abc build' }, repository: 'github:ana/demo', license: 'MIT' },
    archivos: ['src/', 'LICENSE', 'package.json', '.env', 'node_modules/'],
  });
  for (const trozo of ['# demo', 'Hace algo.', 'npx github:ana/demo', 'node bin/demo.js', 'npm test', 'npm run build', 'MIT. Ver [LICENSE](LICENSE).']) assert.ok(md.includes(trozo), trozo);
  assert.ok(!md.includes('secreto'), 'no copia el contenido de los scripts');
  assert.ok(!md.includes('.env') && !md.includes('node_modules'));
});

test('caso límite: sin package.json no inventa comandos ni licencia', () => {
  const md = generarReadme({ carpeta: 'vacia', pkg: null, archivos: [] });
  assert.ok(md.startsWith('# vacia\n'));
  assert.ok(md.includes('TODO'));
  assert.ok(!md.includes('```') && !md.includes('## Licencia'));
});

test('límites: privado sin npx, pnpm, script de test por defecto', () => {
  const md = generarReadme({
    carpeta: 'x',
    pkg: { private: true, bin: { a: 'a.js' }, repository: 'ana/demo', devDependencies: { z: '1' }, scripts: { test: 'echo "Error: no test specified" && exit 1', dev: 'vite' } },
    archivos: ['pnpm-lock.yaml'],
  });
  assert.ok(!md.includes('npx'));
  assert.ok(md.includes('pnpm install') && md.includes('pnpm run dev'));
  assert.ok(!md.includes('pnpm test'));
});

test('el token del remoto git nunca llega al README', () => {
  const config = '[core]\n\tbare = false\n[remote "origin"]\n\turl = https://user:ghp_FALSO@github.com/ana/demo.git\n';
  assert.equal(repoGithub(origenGit(config)), 'ana/demo');
  const md = generarReadme({ carpeta: 'x', pkg: { bin: 'a.js' }, archivos: [], gitConfig: config });
  assert.ok(md.includes('npx github:ana/demo') && !md.includes('ghp_'));
});

test('repoGithub: formatos válidos y otros servidores', () => {
  for (const url of ['git@github.com:ana/demo.git', 'git+https://github.com/ana/demo.git', 'ssh://git@github.com/ana/demo', 'https://github.com/ana/demo/']) assert.equal(repoGithub(url), 'ana/demo', url);
  assert.equal(repoGithub('https://gitlab.com/ana/demo.git'), null);
  assert.equal(repoGithub('https://github.com.malo.test/ana/demo'), null);
  assert.equal(repoGithub(undefined), null);
});

test('CLI: escribe, no pisa sin --forzar', () => {
  const dir = carpetaTemporal();
  writeFileSync(join(dir, 'package.json'), '{"name":"demo"}');
  execFileSync(process.execPath, [BIN, dir, '--escribir']);
  assert.ok(readFileSync(join(dir, 'README.md'), 'utf8').startsWith('# demo'));
  writeFileSync(join(dir, 'README.md'), 'mío');
  const r = spawnSync(process.execPath, [BIN, dir, '--escribir'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ya existe/);
  assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), 'mío');
  execFileSync(process.execPath, [BIN, dir, '--escribir', '--forzar']);
  assert.ok(readFileSync(join(dir, 'README.md'), 'utf8').startsWith('# demo'));
});

test('CLI errores: JSON roto, carpeta inexistente, opción desconocida', () => {
  const dir = carpetaTemporal();
  writeFileSync(join(dir, 'package.json'), '{roto');
  for (const [args, patron] of [[[dir], /JSON válido/], [[join(dir, 'no-existe')], /no se puede abrir/], [['--nada'], /opción desconocida/]]) {
    const r = spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, patron);
  }
});

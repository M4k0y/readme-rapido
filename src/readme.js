// Funciones puras: reciben datos ya leídos y devuelven texto. No tocan disco ni red.

/** Extrae "usuario/repo" de una URL de GitHub. Descarta credenciales incrustadas. */
export function repoGithub(url) {
  if (typeof url !== 'string') return null;
  const m = url.trim().match(
    /^(?:github:|(?:git\+)?(?:https?|ssh|git):\/\/(?:[^/\s]*@)?(?:www\.)?github\.com(?::\d+)?\/|git@github\.com:)?([\w-]+\/[\w.-]+?)(?:\.git)?\/?(?:#.*)?$/
  );
  return m ? m[1] : null;
}

/** URL del remoto "origin" dentro del texto de .git/config. */
export function origenGit(config) {
  const bloque = String(config || '').split(/^\s*\[/m).find((b) => b.startsWith('remote "origin"]'));
  const m = bloque && bloque.match(/^\s*url\s*=\s*(.+?)\s*$/m);
  return m ? m[1] : null;
}

function gestor(pkg, archivos) {
  const declarado = String(pkg.packageManager || '').split('@')[0];
  if (['npm', 'pnpm', 'yarn', 'bun'].includes(declarado)) return declarado;
  if (archivos.includes('pnpm-lock.yaml')) return 'pnpm';
  if (archivos.includes('yarn.lock')) return 'yarn';
  if (archivos.includes('bun.lockb') || archivos.includes('bun.lock')) return 'bun';
  return 'npm';
}

function binarios(pkg) {
  if (typeof pkg.bin === 'string') return [[String(pkg.name || 'cli').split('/').pop(), pkg.bin]];
  return Object.entries(pkg.bin || {});
}

const bloque = (lineas) => ['```bash', ...lineas, '```'].join('\n');

/**
 * @param {{carpeta:string, pkg:object|null, archivos:string[], gitConfig?:string}} datos
 *   archivos = nombres del primer nivel; las carpetas terminan en "/".
 */
export function generarReadme({ carpeta, pkg, archivos, gitConfig }) {
  const p = pkg || {};
  const nombre = p.name || carpeta;
  const repoDeclarado = typeof p.repository === 'string' ? p.repository : p.repository?.url;
  const repo = repoGithub(repoDeclarado) || repoGithub(origenGit(gitConfig));
  const pm = gestor(p, archivos);
  const secciones = [`# ${nombre}`, p.description || '<!-- TODO: una frase: qué problema resuelve y para quién. -->'];

  if (p.engines?.node) secciones.push(`## Requisitos\n\n- Node.js ${p.engines.node}`);

  const bins = binarios(p);
  if (bins.length && repo && !p.private) {
    const lineas = bins.length === 1
      ? [`npx github:${repo}`]
      : bins.map(([cmd]) => `npx -p github:${repo} ${cmd}`);
    secciones.push(`## Uso rápido\n\n${bloque(lineas)}`);
  }

  if (pkg) {
    const pasos = repo ? [`git clone https://github.com/${repo}.git`, `cd ${repo.split('/')[1]}`] : [];
    const hayDeps = Object.keys({ ...p.dependencies, ...p.devDependencies }).length > 0;
    if (hayDeps) pasos.push(`${pm} install`);
    if (pasos.length) secciones.push(`## Instalación\n\n${bloque(pasos)}`);
  }

  if (bins.length) {
    secciones.push(`## Comandos\n\n${bloque(bins.map(([, ruta]) => `node ${ruta.replace(/^\.\//, '')}`))}`);
  }

  // Solo se listan los nombres: el contenido de un script puede llevar datos privados.
  const scripts = Object.keys(p.scripts || {}).filter(
    (s) => !(s === 'test' && /no test specified/.test(p.scripts[s])) && !/^(pre|post)/.test(s)
  );
  if (scripts.length) {
    const cmd = (s) => (s === 'test' && pm === 'bun' ? 'bun run test' : ['test', 'start'].includes(s) || pm === 'yarn' ? `${pm} ${s}` : `${pm} run ${s}`);
    secciones.push(`## Scripts\n\n${bloque(scripts.map(cmd))}`);
  }

  const visibles = archivos
    .filter((a) => !a.startsWith('.') && !['node_modules/', 'README.md'].includes(a))
    .sort((a, b) => b.endsWith('/') - a.endsWith('/') || a.localeCompare(b));
  if (visibles.length) {
    const lista = visibles.slice(0, 20).map((a) => `- \`${a}\``);
    if (visibles.length > 20) lista.push(`- …y ${visibles.length - 20} más`);
    secciones.push(`## Estructura\n\n${lista.join('\n')}`);
  }

  secciones.push('## Límites\n\n<!-- TODO: qué NO hace. -->');

  const archivoLicencia = archivos.find((a) => /^(licen[cs]e|copying)(\.\w+)?$/i.test(a));
  const licencia = typeof p.license === 'string' && p.license !== 'UNLICENSED' ? p.license : null;
  if (licencia || archivoLicencia) {
    const enlace = archivoLicencia ? `[${archivoLicencia}](${archivoLicencia})` : '';
    const texto = licencia && !/^SEE LICEN/i.test(licencia)
      ? `${licencia}${enlace ? `. Ver ${enlace}.` : '.'}`
      : enlace ? `Ver ${enlace}.` : null;
    if (texto) secciones.push(`## Licencia\n\n${texto}`);
  }

  return secciones.join('\n\n') + '\n';
}

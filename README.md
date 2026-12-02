# readme-rapido

¿Tu proyecto no tiene README? Genera un borrador en español a partir de la carpeta y del `package.json`. Sin dependencias, Node 18 o superior.

Dentro de la carpeta de tu proyecto:

```bash
npx github:M4k0y/readme-rapido
```

Eso solo lo muestra. Para guardarlo como `README.md`:

```bash
npx github:M4k0y/readme-rapido --escribir
```

Otra carpeta: añade su ruta. Para sustituir un README existente hace falta `--escribir --forzar`.

## Qué incluye

Título, descripción, versión de Node, uso con `npx` (si hay `bin` y repositorio en GitHub), instalación, scripts, estructura del primer nivel y licencia. Cada sección sale solo si hay datos; lo que no puede saber queda como comentario `TODO`.

## Límites

- Es un borrador: revísalo antes de publicarlo. No comprueba que los comandos funcionen ni que el repositorio sea público.
- Los comandos solo salen en proyectos Node con `package.json`. En otros, solo título, estructura, licencia (si hay archivo) y huecos.
- No lee tu código ni usa IA. No usa la red al generar (`npx` sí la usa para descargar la herramienta).
- No lee el texto de `LICENSE`: sin campo `license`, solo lo enlaza.
- No entiende monorepos: mira una carpeta.
- No lee el remoto de git en worktrees ni submódulos.

## Privacidad

De los scripts copia el nombre, no el contenido. Del remoto de git toma solo `usuario/repo`. No lista archivos ocultos como `.env`, pero sí los nombres de los demás archivos del primer nivel y la descripción de tu `package.json`.

Tests: `npm test`. Licencia: MIT.

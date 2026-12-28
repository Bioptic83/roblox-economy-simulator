'use strict';

/* Optional one-file build. No packages, transpilation or minification required. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8').replace(/\r\n?/g, '\n');
const data = (relative, mime) =>
  `data:${mime};base64,` + fs.readFileSync(path.join(root, relative)).toString('base64');

function portable() {
  let page = read('index.html');
  const css = [];
  const scripts = [];
  page = page.replace(/  <link rel="stylesheet" href="(src\/[\w-]+\.css)">\n/g, (_, file) => {
    css.push(read(file));
    return '';
  });
  page = page.replace(/  <script defer src="(src\/[\w-]+\.js)"><\/script>\n/g, (_, file) => {
    scripts.push(read(file));
    return '';
  });
  const style = css.join('\n').replaceAll('../assets/dm-sans.woff2', data('assets/dm-sans.woff2', 'font/woff2'));
  const code = scripts.join('\n');
  if (!code || !style || /<\/script/i.test(code) || /<\/style/i.test(style)) {
    throw new Error('Review the local resource list before building.');
  }
  const hash = createHash('sha256').update(code, 'utf8').digest('base64');
  const licenses = ['LICENSE', 'assets/OFL.txt'].map(read).join('\n\n')
    .replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  page = page
    .replace("script-src 'self'", `script-src 'sha256-${hash}'`)
    .replace("font-src 'self'", 'font-src data:')
    .replaceAll('assets/mark.svg', data('assets/mark.svg', 'image/svg+xml'))
    .replace('</head>', () => `<style>${style}</style>\n</head>`)
    .replace('</body>', () =>
      `<template id="licenses"><pre>${licenses}</pre></template>\n<script>${code}</script>\n</body>`);
  if (/(?:href|src)="(?:src|assets)\//.test(page)) throw new Error('A local dependency was not bundled.');
  return page;
}

if (require.main === module) {
  const output = path.join(root, 'dist', 'RollLab.html');
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, portable());
  console.log('Built dist/RollLab.html');
}

module.exports = portable;

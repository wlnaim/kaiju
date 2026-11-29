import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');

const ITEMS = [
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'sw.js',
  '_headers',
  'icons',
  'src',
  'assets',
];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

for (const item of ITEMS) {
  cpSync(resolve(root, item), resolve(dist, item), { recursive: true });
}

console.log(`Build listo en ${dist} (${ITEMS.length} entradas copiadas).`);

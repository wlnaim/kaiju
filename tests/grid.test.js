import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPath } from '../src/sim/grid.js';
import { createState, dispatch, canPlace } from '../src/sim/sim.js';
import { CATALOG } from '../src/sim/config.js';

test('findPath: ruta de menor coste y determinista', () => {
  const cost = (x, y) => (x === 1 && y < 3 ? Infinity : 1); // muro vertical con paso por y=3
  const a = findPath({ x: 0, y: 0 }, (x, y) => x === 2 && y === 0, cost);
  const b = findPath({ x: 0, y: 0 }, (x, y) => x === 2 && y === 0, cost);
  assert.deepEqual(a, b);
  assert.equal(a.length, 9); // baja a y=3, cruza y vuelve a subir
  assert.deepEqual(a[0], { x: 0, y: 0 });
  assert.deepEqual(a[a.length - 1], { x: 2, y: 0 });
});

test('findPath: sin ruta devuelve null', () => {
  assert.equal(findPath({ x: 0, y: 0 }, (x) => x === 5, (x) => (x === 2 ? Infinity : 1)), null);
});

test('catalogo y presupuestos del GDD 7.1', () => {
  assert.equal(CATALOG.corral.cost, 30);
  assert.equal(CATALOG.piso.cost, 10);
  assert.equal(CATALOG.lago.cost, 40);
  assert.equal(CATALOG.duchita.cost, 25);
  assert.equal(CATALOG.comedero.cost, 40);
  assert.equal(CATALOG.bunker.cost, 45);
  assert.equal(CATALOG.camino.cost, 5);
  assert.deepEqual([1, 2, 3, 4].map((n) => createState(n).budget), [60, 75, 90, 110]);
  assert.deepEqual([CATALOG.corral.w, CATALOG.corral.h], [2, 3]);
  assert.deepEqual([CATALOG.lago.w, CATALOG.lago.h], [2, 2]);
});

test('grilla de construccion 6 x 8 y vista previa con coste y huella', () => {
  const st = createState(1);
  assert.equal(st.terrain.length, 48);
  const c = canPlace(st, 'corral', 3, 1);
  assert.equal(c.ok, true);
  assert.equal(c.cost, 30);
  assert.equal(c.tiles.length, 6);
  assert.equal(canPlace(st, 'corral', 5, 1).ok, false, 'fuera de la grilla');
});

test('reglas de construccion: terreno, ocupacion y unicidad', () => {
  const st = createState(1);
  assert.match(canPlace(st, 'corral', 0, 1).reason, /bebedero/);
  assert.equal(canPlace(st, 'corral', 3, 2).ok, false, 'invade el huerto');
  assert.equal(canPlace(st, 'camino', 2, 4).ok, false, 'no se construye sobre el huerto');
  assert.equal(canPlace(st, 'camino', 0, 0).ok, false, 'no sobre el camino exterior');
  assert.equal(dispatch(st, { type: 'place', piece: 'corral', x: 3, y: 1 }).ok, true);
  assert.match(canPlace(st, 'corral', 4, 1).reason, /Ya construiste/);
  assert.equal(canPlace(st, 'lago', 0, 0).ok, false, 'pieza no disponible en este nivel');
});

test('el lago solo va en la zona excavable', () => {
  const st = createState(2);
  assert.match(canPlace(st, 'lago', 0, 5).reason, /zona excavable/);
  assert.equal(canPlace(st, 'lago', 0, 2).ok, false, 'invade el barro');
  assert.equal(canPlace(st, 'lago', 1, 1).ok, true);
});

test('presupuesto: no se puede gastar mas que B y deshacer reembolsa', () => {
  const st = createState(2); // B = 75
  assert.equal(dispatch(st, { type: 'place', piece: 'lago', x: 1, y: 1 }).ok, true); // 40
  for (let x = 0; x < 3; x++) assert.equal(dispatch(st, { type: 'place', piece: 'piso', x, y: 4 }).ok, true); // 70
  assert.equal(st.spent, 70);
  const r = dispatch(st, { type: 'place', piece: 'piso', x: 3, y: 4 });
  assert.equal(r.ok, false);
  assert.match(r.reason, /Presupuesto/);
  assert.equal(dispatch(st, { type: 'undo' }).ok, true);
  assert.equal(st.spent, 60);
  assert.equal(st.pieces.filter((p) => p.type === 'piso').length, 2);
  assert.equal(dispatch(st, { type: 'place', piece: 'piso', x: 3, y: 4 }).ok, true);
});

test('deshacer solo existe en la planificacion y nunca vende lo ya confirmado', () => {
  const st = createState(2);
  assert.equal(dispatch(st, { type: 'undo' }).ok, false, 'nada que deshacer');
  dispatch(st, { type: 'place', piece: 'lago', x: 1, y: 1 });
  dispatch(st, { type: 'start' });
  assert.equal(dispatch(st, { type: 'undo' }).ok, false);
  assert.equal(st.spent, 40);
});

test('la simulacion (src/sim) no toca el DOM ni la red', () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'sim');
  for (const f of fs.readdirSync(dir)) {
    const code = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const banned of ['document.', 'window.', 'localStorage', 'fetch(', 'requestAnimationFrame', 'Math.random', 'Date.now', 'performance.now']) {
      assert.equal(code.includes(banned), false, `${f} usa ${banned}`);
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTerrain, loadBones, tempRate, dailyDemandM } from '../src/sim/physics.js';
import { forecastTable } from '../src/sim/levelLogic.js';
import { createState } from '../src/sim/sim.js';
import { F_LAKE, Q } from '../src/sim/config.js';

const near = (a, b, eps = 0.005) => assert.ok(Math.abs(a - b) <= eps, `${a} no es ~${b}`);

test('GDD 6.3: s=10, q=12, f=0 => Rt ~ 0,83 y Rh = 10', () => {
  near(loadTerrain(10, 0, 12), 0.83);
  near(loadBones(10, 0), 10, 1e-9);
});

test('GDD 6.3: en el lago (f=0,93) los huesos bajan a ~ 0,70', () => {
  near(loadBones(10, F_LAKE), 0.7);
  near(loadTerrain(10, F_LAKE, Q.lake), 0.0875, 1e-3);
});

test('la losa solo baja el terreno: los huesos no dependen de q', () => {
  assert.ok(loadTerrain(10, 0, Q.slab) < loadTerrain(10, 0, Q.grass));
  assert.equal(loadBones(10, 0), 10);
});

test('barro a escala 10 supera 1,5 (se hunde) y la losa no', () => {
  assert.ok(loadTerrain(10, 0, Q.mud) > 1.5);
  assert.ok(loadTerrain(10, 0, Q.slab) < 1);
});

test('temperatura: K*(h - c/s); el cachorro se enfria solo, el gigante no', () => {
  near(tempRate(10, 'air'), 0.8, 1e-9);
  near(tempRate(10, 'lake'), -2.0, 1e-9);
  near(tempRate(10, 'shower'), -3.6, 1e-9);
  assert.ok(tempRate(1, 'air') < 0);
  assert.ok(tempRate(10, 'air', true) > tempRate(10, 'air'));
});

test('hambre: demanda diaria 10 M kcal a escala 10 y x1000 menos a escala 1', () => {
  near(dailyDemandM(10), 10, 1e-9);
  near(dailyDemandM(1), 0.01, 1e-9);
});

test('tabla de pronostico del nivel 2 (escala 10)', () => {
  const t = Object.fromEntries(forecastTable(createState(2)).map((r) => [r.key, r]));
  near(t.slab.rt, 0.83);
  near(t.mud.rt, 2.5);
  near(t.lake.rh, 0.7);
});

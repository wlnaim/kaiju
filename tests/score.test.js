import test from 'node:test';
import assert from 'node:assert/strict';
import { computeScore, rankOf, lim, efficiencyBudget, efficiencyTime, fichasForWin, starsFrom } from '../src/sim/score.js';
import { recordWin, levelRecord } from '../src/ui/storage.js';

test('GDD 8: ejemplo B=100, G=80, G*=75, eT=0,5, d=1, c=2 => 1549 y rango S', () => {
  const r = computeScore({ B: 100, G: 80, Gstar: 75, Tp: 100, T: 75, Tstar: 50, d: 1, c: 2 });
  assert.equal(r.eT, 0.5);
  assert.equal(r.eB, 0.8);
  assert.equal(r.P, 1549);
  assert.equal(r.rank, 'S');
});

test('lim acota a [0,1]', () => {
  assert.equal(lim(-3), 0);
  assert.equal(lim(0.4), 0.4);
  assert.equal(lim(7), 1);
  assert.equal(efficiencyBudget(100, 120, 75), 0); // gasto por encima del presupuesto
  assert.equal(efficiencyBudget(100, 60, 75), 1); // mejor que el gasto eficiente
  assert.equal(efficiencyTime(100, 130, 50), 0);
  assert.equal(efficiencyTime(100, 20, 50), 1);
});

test('rangos B/A/S y limites de la formula (1.000 a 1.714)', () => {
  assert.equal(rankOf(1000), 'B');
  assert.equal(rankOf(1249), 'B');
  assert.equal(rankOf(1250), 'A');
  assert.equal(rankOf(1499), 'A');
  assert.equal(rankOf(1500), 'S');
  assert.equal(rankOf(1714), 'S');
  const min = computeScore({ B: 60, G: 60, Gstar: 30, Tp: 100, T: 100, Tstar: 40, d: 0, c: 0 });
  assert.equal(min.P, 1000);
  assert.equal(min.rank, 'B');
  const max = computeScore({ B: 60, G: 30, Gstar: 30, Tp: 100, T: 40, Tstar: 40, d: 1, c: 2 });
  assert.equal(max.P, 1714);
});

test('la racha c suma 4 % por acierto y se acota a 0-2', () => {
  const base = { B: 60, G: 60, Gstar: 30, Tp: 100, T: 100, Tstar: 40, d: 0 };
  assert.equal(computeScore({ ...base, c: 1 }).P, 1040);
  assert.equal(computeScore({ ...base, c: 2 }).P, 1080);
  assert.equal(computeScore({ ...base, c: 9 }).P, 1080);
});

test('GDD 9: primera victoria con 3 estrellas = 20 + 80 + 40 = 140 fichas', () => {
  assert.equal(fichasForWin(0, 3), 140);
  assert.equal(fichasForWin(0, 1), 100);
  assert.equal(fichasForWin(0, 2), 120);
});

test('GDD 9: repetir da 20 por victoria y +20 por cada estrella nueva', () => {
  assert.equal(fichasForWin(1, 1), 20);
  assert.equal(fichasForWin(1, 3), 60);
  assert.equal(fichasForWin(2, 3), 40);
  assert.equal(fichasForWin(3, 3), 20);
});

test('la campana de 24 niveles con 3 estrellas entrega 3.360 fichas (GDD 9)', () => {
  assert.equal(24 * fichasForWin(0, 3), 3360);
});

test('estrellas: 1 por ganar; la 2.a y la 3.a son acumulativas', () => {
  assert.equal(starsFrom(false, true, true), 0);
  assert.equal(starsFrom(true, false, true), 1);
  assert.equal(starsFrom(true, true, false), 2);
  assert.equal(starsFrom(true, true, true), 3);
});

test('progreso: recordWin acumula fichas, conserva el mejor y desbloquea el siguiente nivel', () => {
  const profile = { v: 1, character: 'axel', unlocked: 1, fichas: 0, levels: {}, seen: {} };
  const res3 = { win: true, stars: 3, score: { P: 1600, rank: 'S' } };
  const a = recordWin(profile, 1, res3, 4);
  assert.equal(a.fichas, 140);
  assert.equal(a.firstWin, true);
  assert.equal(profile.unlocked, 2);
  const res1 = { win: true, stars: 1, score: { P: 1100, rank: 'B' } };
  const b = recordWin(profile, 1, res1, 4);
  assert.equal(b.fichas, 20);
  assert.equal(b.newBest, false);
  assert.deepEqual(levelRecord(profile, 1), { stars: 3, best: 1600, rank: 'S' });
  assert.equal(profile.fichas, 160);
  recordWin(profile, 4, res3, 4);
  assert.equal(profile.unlocked, 2, 'el ultimo nivel no desbloquea nada mas');
});

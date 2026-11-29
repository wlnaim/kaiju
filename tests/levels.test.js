// Guiones headless por nivel: cada uno se puede ganar con 3 estrellas y tambien perder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { play } from './helpers.js';
import { createState, dispatch, canDo, step } from '../src/sim/sim.js';
import { forecastArc } from '../src/sim/levelLogic.js';

const call = [{ t: 0, action: { type: 'call' } }];
const evac = (t) => ({ t, action: { type: 'evacuate' } });
const saludo = (x, y) => ({ t: -1, action: { type: 'saludo', x, y } });
const convoys = (times) => times.map((t) => ({ t, action: { type: 'convoy' } }));

/* ------------------------------------------------------------------ Nivel 1 */
const L1_BUILDS = [
  { piece: 'corral', x: 3, y: 1 },
  { piece: 'camino', x: 1, y: 5 },
  { piece: 'camino', x: 1, y: 4 },
];

test('N1 gana con 3 estrellas: corral + camino alrededor del huerto + llamar al instante', () => {
  const { st } = play(1, { builds: L1_BUILDS, at: call });
  const r = st.result;
  assert.equal(r.win, true);
  assert.equal(r.stars, 3);
  assert.deepEqual(r.objectives, [true, true, true]);
  assert.equal(st.lv.huertoHit, false);
  assert.ok(st.lv.tEnter < 60, 'dentro del corral antes del 2.o estiron');
  assert.equal(r.G, 40);
  assert.equal(r.score.rank, 'S');
});

test('N1: sin camino Bombo cruza el huerto y solo gana 1 estrella', () => {
  const { st } = play(1, { builds: [{ piece: 'corral', x: 3, y: 1 }], at: call });
  assert.equal(st.result.win, true);
  assert.equal(st.result.stars, 1);
  assert.equal(st.lv.huertoHit, true);
  assert.equal(st.result.raw.obj2, false);
});

test('N1: llamar tarde (ya pisó el huerto) gana 1 estrella', () => {
  const { st } = play(1, { builds: L1_BUILDS, at: [{ t: 9, action: { type: 'call' } }] });
  assert.equal(st.result.win, true);
  assert.equal(st.result.stars, 1);
});

test('N1 pierde: si no lo llamas escapa al camino exterior', () => {
  const { st } = play(1, { builds: L1_BUILDS });
  assert.equal(st.result.win, false);
  assert.equal(st.result.stars, 0);
  assert.match(st.result.reason, /camino exterior/);
  assert.equal(st.result.score, null);
});

test('N1: Llamar exige haber construido el corral', () => {
  const st = createState(1);
  dispatch(st, { type: 'start' });
  dispatch(st, { type: 'answer', choice: 2 });
  assert.equal(canDo(st, 'call'), false);
  assert.match(dispatch(st, { type: 'call' }).reason, /CORRAL/);
});

/* ------------------------------------------------------------------ Nivel 2 */
const L2_BUILDS = [{ piece: 'lago', x: 1, y: 1 }, { piece: 'piso', x: 2, y: 4 }, { piece: 'piso', x: 2, y: 3 }];

test('N2 gana con 3 estrellas: losas en la ruta sobre el barro y lago cerca', () => {
  const { st } = play(2, { builds: L2_BUILDS });
  const r = st.result;
  assert.equal(r.win, true);
  assert.equal(r.stars, 3);
  assert.equal(st.lv.sunk, 0);
  assert.ok(st.lv.critBone <= 5, `sobrecarga osea ${st.lv.critBone}`);
  assert.ok(r.T >= 20, 'permanece 20 s en el lago');
  assert.equal(r.G, 60);
});

test('N2: lago lejos de la ruta recta => mas de 5 s de sobrecarga osea => 2 estrellas', () => {
  const { st } = play(2, { builds: [{ piece: 'lago', x: 4, y: 1 }, { piece: 'piso', x: 4, y: 4 }, { piece: 'piso', x: 4, y: 3 }] });
  assert.equal(st.result.win, true);
  assert.equal(st.lv.sunk, 0);
  assert.ok(st.lv.critBone > 5);
  assert.equal(st.result.stars, 2);
});

test('N2: una casilla de barro sin losa se hunde => gana con 1 estrella', () => {
  const { st } = play(2, { builds: [{ piece: 'lago', x: 1, y: 1 }, { piece: 'piso', x: 2, y: 4 }] });
  assert.equal(st.result.win, true);
  assert.equal(st.lv.sunk, 1);
  assert.equal(st.result.stars, 1);
});

test('N2 pierde: sin losas el barro se hunde y la carga critica dura 20 s', () => {
  const { st } = play(2, { builds: [{ piece: 'lago', x: 1, y: 1 }] });
  assert.equal(st.result.win, false);
  assert.equal(st.lv.sunk, 2);
  assert.match(st.result.reason, /20 s/);
});

test('N2 pierde: sin lago los huesos aguantan 20 s criticos y se acabo', () => {
  const { st } = play(2, { builds: [{ piece: 'piso', x: 2, y: 4 }] });
  assert.equal(st.result.win, false);
  assert.ok(st.t > 20 && st.t < 21);
});

test('N2: la losa sube q (terreno) pero no baja los huesos; el lago baja ambos', () => {
  const st = createState(2);
  dispatch(st, { type: 'place', piece: 'lago', x: 1, y: 1 });
  dispatch(st, { type: 'place', piece: 'piso', x: 2, y: 4 });
  dispatch(st, { type: 'place', piece: 'piso', x: 2, y: 3 });
  dispatch(st, { type: 'start' });
  dispatch(st, { type: 'answer', choice: 1 });
  // sobre la losa (t ~ 2.5 s): terreno <= 1 y huesos criticos
  while (st.t < 2.6) step(st, 0.05);
  assert.ok(st.lv.rt <= 1, `Rt en losa = ${st.lv.rt}`);
  assert.ok(st.lv.rh > 1.5, `Rh fuera del lago = ${st.lv.rh}`);
  while (!st.lv.inLake) step(st, 0.05);
  step(st, 0.05);
  assert.ok(st.lv.rh <= 1, `Rh en el lago = ${st.lv.rh}`);
});

/* ------------------------------------------------------------------ Nivel 3 */
const L3_BUILDS = [{ piece: 'comedero', x: 4, y: 1 }, { piece: 'duchita', x: 3, y: 2 }];
const GOOD_CONVOYS = [0, 36, 72, 108, 144];

test('N3 gana con 3 estrellas: comedero + duchita pegada + convoyes espaciados', () => {
  const { st } = play(3, { builds: L3_BUILDS, at: convoys(GOOD_CONVOYS) });
  const r = st.result;
  assert.equal(r.win, true);
  assert.equal(r.stars, 3);
  assert.equal(st.lv.delivered, 10);
  assert.equal(st.lv.emptySec, 0);
  assert.equal(st.lv.waitSec, 0);
  assert.ok(st.kaiju.T < 80);
  assert.ok(st.kaiju.T >= st.level.params.tMin, 'la temperatura no cae por debajo del minimo');
  assert.equal(r.G, 65);
  assert.ok(r.G <= 85, 'cabe holgado en el presupuesto de 90 (el GDD cita 85 con 4 tramos de camino)');
});

test('N3: despachar los 5 convoyes de golpe llena el silo, hay camiones en espera => 2 estrellas', () => {
  const { st } = play(3, { builds: L3_BUILDS, at: convoys([0, 0, 0, 0, 0]) });
  assert.equal(st.result.win, true);
  assert.ok(st.lv.waitSec > 0);
  assert.equal(st.result.stars, 2);
});

test('N3: el primer convoy tarde deja el silo vacio un rato => 1 estrella', () => {
  const { st } = play(3, { builds: L3_BUILDS, at: convoys([40, 70, 100, 130, 150]) });
  assert.equal(st.result.win, true);
  assert.ok(st.lv.emptySec > 0);
  assert.equal(st.result.stars, 1);
});

test('N3 pierde: sin convoyes el silo se vacia y pasan 20 s', () => {
  const { st } = play(3, { builds: L3_BUILDS });
  assert.equal(st.result.win, false);
  assert.match(st.result.reason, /silo/);
});

test('N3 pierde: sin duchita Bombo se cuece yendo y viniendo del lago (T >= 90 durante 20 s)', () => {
  const { st } = play(3, { builds: [{ piece: 'comedero', x: 4, y: 1 }], at: convoys(GOOD_CONVOYS) });
  assert.equal(st.result.win, false);
  assert.match(st.result.reason, /temperatura/);
});

test('N3 pierde: sin duchita, aunque el comedero este junto al lago, termina el dia con T >= 80', () => {
  const road = [1, 2, 3, 4, 5].map((y) => ({ piece: 'camino', x: 5, y }));
  const { st } = play(3, { builds: [{ piece: 'comedero', x: 4, y: 6 }, ...road], at: convoys(GOOD_CONVOYS) });
  assert.equal(st.result.win, false);
  assert.ok(st.kaiju.T >= 80);
});

test('N3 pierde: una duchita lejos del comedero no basta', () => {
  const { st } = play(3, { builds: [{ piece: 'comedero', x: 4, y: 1 }, { piece: 'duchita', x: 3, y: 4 }], at: convoys(GOOD_CONVOYS) });
  assert.equal(st.result.win, false);
});

test('N3: el silo se vacia de forma continua (10 M kcal por dia de 180 s)', () => {
  const st = createState(3);
  dispatch(st, { type: 'start' });
  dispatch(st, { type: 'answer', choice: 0 });
  const s0 = st.lv.silo;
  for (let i = 0; i < 200; i++) step(st, 0.05); // 10 s
  assert.ok(Math.abs(s0 - st.lv.silo - (10 / 180) * 10) < 1e-6);
});

test('N3: los camiones necesitan camino conectado al comedero', () => {
  const { st } = play(3, { builds: [{ piece: 'comedero', x: 1, y: 3 }, { piece: 'duchita', x: 3, y: 3 }], at: convoys([0]) });
  assert.equal(st.lv.delivered, 0, 'sin tramos de camino no se entrega nada');
  assert.ok(st.lv.waitSec > 0);
});

/* ------------------------------------------------------------------ Nivel 4 */
const BUNKER = [{ piece: 'bunker', x: 4, y: 2 }];

test('N4 gana con 3 estrellas: saludo desde el lado correcto + bunker + evacuar', () => {
  const { st } = play(4, { builds: BUNKER, at: [saludo(0, 3), evac(0)] });
  const r = st.result;
  assert.equal(r.win, true);
  assert.equal(r.stars, 3);
  assert.deepEqual(st.lv.lost, []);
  assert.deepEqual(st.lv.exposed, []);
  assert.ok(st.lv.people.every((m) => m.mode === 'in'));
  assert.equal(r.G, 45);
  assert.equal(r.score.rank, 'S');
});

test('N4: el pronostico de Caos coincide con lo que ocurre en el saludo', () => {
  const st = createState(4);
  dispatch(st, { type: 'place', piece: 'bunker', x: 4, y: 2 });
  dispatch(st, { type: 'saludo', x: 2, y: 0 });
  const fc = forecastArc(st);
  assert.deepEqual([...fc.structs].sort(), ['casa', 'granero']);
  const { st: end } = play(4, { builds: BUNKER, at: [saludo(2, 0), evac(0)] });
  assert.deepEqual([...end.lv.lost].sort(), ['casa', 'granero']);
});

test('N4: sacrificar el granero salva la casa => 2 estrellas', () => {
  const { st } = play(4, { builds: BUNKER, at: [saludo(0, 2), evac(0)] });
  assert.equal(st.result.win, true);
  assert.deepEqual(st.lv.lost, ['granero']);
  assert.equal(st.result.stars, 2);
});

test('N4: perder la casa deja 1 estrella (hay al menos 1 estructura en pie)', () => {
  const { st } = play(4, { builds: BUNKER, at: [saludo(5, 1), evac(0)] });
  assert.equal(st.result.win, true);
  assert.deepEqual(st.lv.lost, ['casa']);
  assert.equal(st.result.stars, 1);
});

test('N4 pierde: sin evacuar una persona queda expuesta dentro del arco', () => {
  const { st } = play(4, { builds: BUNKER, at: [saludo(0, 3)] });
  assert.equal(st.result.win, false);
  assert.ok(st.lv.exposed.length > 0);
  assert.match(st.result.reason, /expuesta/);
});

test('N4 pierde sin bunker: para cualquier punto de saludo', () => {
  const free = [];
  const st0 = createState(4);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) if (dispatch(st0, { type: 'saludo', x, y }).ok) free.push({ x, y });
  assert.ok(free.length > 20);
  for (const f of free) {
    const { st } = play(4, { at: [saludo(f.x, f.y)] });
    assert.equal(st.result.win, false, `saludo (${f.x},${f.y})`);
  }
});

test('N4 pierde con bunker construido pero sin evacuar: para cualquier punto de saludo', () => {
  const st0 = createState(4);
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 6; x++) {
      if (!dispatch(st0, { type: 'saludo', x, y }).ok) continue;
      const { st } = play(4, { builds: BUNKER, at: [saludo(x, y)] });
      assert.equal(st.result.win, false, `saludo (${x},${y})`);
    }
  }
});

test('N4: sin bunker no se puede evacuar', () => {
  const st = createState(4);
  dispatch(st, { type: 'start' });
  dispatch(st, { type: 'answer', choice: 1 });
  assert.equal(canDo(st, 'evacuate'), false);
  assert.match(dispatch(st, { type: 'evacuate' }).reason, /BÚNKER/);
});

test('N4 pierde: evacuar demasiado tarde (el saludo llega antes que la persona)', () => {
  const { st } = play(4, { builds: BUNKER, at: [saludo(0, 3), evac(36)] });
  assert.equal(st.result.win, false);
});

test('N4: los tramos de camino aceleran la evacuacion y bajan el tiempo (a cambio de obra)', () => {
  const slow = play(4, { builds: BUNKER, at: [saludo(0, 3), evac(0)] }).st.result;
  const fast = play(4, {
    builds: [...BUNKER, { piece: 'camino', x: 1, y: 2 }, { piece: 'camino', x: 2, y: 2 }, { piece: 'camino', x: 3, y: 2 }],
    at: [saludo(0, 3), evac(0)],
  }).st.result;
  assert.ok(fast.T < slow.T);
  assert.equal(fast.G, 60);
  assert.equal(fast.stars, 3);
});

/* ------------------------------------------------------------------ general */
test('cada nivel se puede perder sin hacer nada (y la sim termina)', () => {
  for (const id of [1, 2, 3, 4]) {
    const { st } = play(id, {});
    assert.equal(st.phase, 'ended', `nivel ${id}`);
    assert.equal(st.result.win, false, `nivel ${id}`);
  }
});

test('la simulacion es determinista: mismo guion => mismo estado final', () => {
  const run = () => play(3, { builds: L3_BUILDS, at: convoys(GOOD_CONVOYS) }).st;
  const a = JSON.stringify(run());
  const b = JSON.stringify(run());
  assert.equal(a, b);
  const r1 = JSON.stringify(play(1, { builds: L1_BUILDS, at: call }).st);
  const r2 = JSON.stringify(play(1, { builds: L1_BUILDS, at: call }).st);
  assert.equal(r1, r2);
});

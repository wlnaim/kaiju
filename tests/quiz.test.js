import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTIONS } from '../src/sim/quiz.js';
import { LEVELS } from '../src/sim/levels.js';
import { createState, dispatch, step } from '../src/sim/sim.js';
import { play } from './helpers.js';

test('banco: 8 preguntas de 3 opciones con respuesta valida', () => {
  const ids = Object.keys(QUESTIONS);
  assert.equal(ids.length, 8);
  for (const id of ids) {
    const q = QUESTIONS[id];
    assert.equal(q.options.length, 3, id);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < 3, id);
    assert.ok(q.why.length > 10, id);
  }
});

test('las 3 preguntas oficiales del Mundo 1 (GDD 12) estan en el banco', () => {
  assert.ok(QUESTIONS.peso.options[QUESTIONS.peso.answer].includes('1.000'));
  assert.ok(QUESTIONS.lago.options[QUESTIONS.lago.answer].includes('empuje del agua'));
  assert.ok(QUESTIONS.piel.options[QUESTIONS.piel.answer].includes('menos piel'));
});

test('cada nivel tiene 2 predicciones y las 8 del banco se usan una vez', () => {
  const used = [];
  for (const L of Object.values(LEVELS)) {
    assert.equal(L.quizzes.length, 2);
    for (const q of L.quizzes) assert.ok(QUESTIONS[q], q);
    used.push(...L.quizzes);
  }
  assert.equal(new Set(used).size, 8);
});

test('la pregunta 1 aparece al iniciar y pausa la simulacion hasta responder', () => {
  const st = createState(1);
  dispatch(st, { type: 'place', piece: 'corral', x: 3, y: 1 });
  dispatch(st, { type: 'start' });
  assert.equal(st.quiz.pending.slot, 0);
  assert.equal(dispatch(st, { type: 'call' }).ok, false, 'no se puede actuar con una pregunta pendiente');
  step(st, 0.05);
  assert.equal(st.t, 0, 'el tiempo no avanza con una pregunta pendiente');
  assert.equal(dispatch(st, { type: 'answer', choice: 0 }).ok, true);
  assert.equal(st.quiz.pending, null);
});

test('equivocarse no impide ganar, solo baja la racha c', () => {
  const builds = [{ piece: 'corral', x: 3, y: 1 }, { piece: 'camino', x: 1, y: 5 }, { piece: 'camino', x: 1, y: 4 }];
  const at = [{ t: 0, action: { type: 'call' } }];
  const good = play(1, { builds, at });
  const bad = play(1, { builds, at, answers: [0, 0] }); // las correctas son 2 y 1
  assert.equal(good.st.result.win, true);
  assert.equal(bad.st.result.win, true);
  assert.equal(good.st.result.score.c, 2);
  assert.equal(bad.st.result.score.c, 0);
  assert.ok(good.st.result.score.P > bad.st.result.score.P);
  assert.equal(good.st.result.stars, bad.st.result.stars);
});

test('la pregunta 2 sale en el momento clave del nivel y vuelve a pausar el tiempo', () => {
  const st = createState(2);
  dispatch(st, { type: 'place', piece: 'lago', x: 1, y: 1 });
  dispatch(st, { type: 'start' });
  dispatch(st, { type: 'answer', choice: 1 });
  let guard = 0;
  while (!st.quiz.pending && st.phase === 'run' && guard++ < 2000) step(st, 0.05);
  assert.equal(st.quiz.pending.slot, 1);
  assert.ok(st.t >= st.level.quizAt);
  const t = st.t;
  step(st, 0.05);
  assert.equal(st.t, t);
});

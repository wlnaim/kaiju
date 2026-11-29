// Utilidades de prueba: ejecutan guiones de acciones sobre la simulacion sin DOM.
import { createState, dispatch, step, canPlace } from '../src/sim/sim.js';
import { QUESTIONS } from '../src/sim/quiz.js';
import { TICK } from '../src/sim/config.js';

/**
 * Juega un nivel con un guion.
 *  builds:  [{piece,x,y}] construidos en la planificacion (deben ser validos)
 *  answers: [i0, i1] indices elegidos para las 2 preguntas (por defecto, las correctas)
 *  at:      [{t, action}] acciones durante la simulacion (t en segundos de simulacion)
 *  maxT:    limite de seguridad
 */
export function play(levelId, { builds = [], answers, at = [], maxT = 400 } = {}) {
  const st = createState(levelId);
  for (const b of builds) {
    const r = dispatch(st, { type: 'place', piece: b.piece, x: b.x, y: b.y });
    if (!r.ok) throw new Error(`Construccion invalida ${JSON.stringify(b)}: ${r.reason}`);
  }
  for (const a of at.filter((e) => e.t < 0)) dispatch(st, a.action); // acciones previas (p. ej. fijar saludo)
  dispatch(st, { type: 'start' });
  const queue = [...at.filter((e) => e.t >= 0)].sort((a, b) => a.t - b.t);
  const log = [];
  let n = 0;
  while (st.phase === 'run' && st.t < maxT) {
    if (st.quiz.pending) {
      const slot = st.quiz.pending.slot;
      const correct = QUESTIONS[st.quiz.pending.id].answer;
      const choice = answers ? answers[slot] : correct;
      dispatch(st, { type: 'answer', choice });
      continue;
    }
    while (queue.length && queue[0].t <= st.t + 1e-9) {
      const e = queue.shift();
      log.push({ t: st.t, action: e.action, result: dispatch(st, e.action) });
    }
    step(st, TICK);
    n++;
  }
  return { st, log, ticks: n };
}

export { createState, dispatch, canPlace };

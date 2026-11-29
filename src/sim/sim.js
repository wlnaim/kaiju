// Nucleo de la simulacion determinista (GDD 13: simulacion separada del render).
// El estado es un objeto serializable. La UI solo lo lee y despacha acciones; `step` avanza el tiempo.
import { TICK, GRID_W, GRID_H, CATALOG } from './config.js';
import { LEVELS } from './levels.js';
import { QUESTIONS } from './quiz.js';
import { computeScore, starsFrom } from './score.js';
import { inBounds } from './grid.js';
import { pieceAt, addPiece, terrainAt, round2 } from './world.js';
import { HANDLERS } from './levelLogic.js';
import { clamp } from './physics.js';

const SINGLE = new Set(['corral', 'lago', 'comedero', 'duchita', 'bunker']);

/** Crea el estado inicial de un nivel (fase "plan", presupuesto completo). */
export function createState(levelId) {
  const level = LEVELS[levelId];
  const st = {
    levelId,
    level,
    phase: 'plan', // plan | run | ended
    t: 0,
    budget: level.budget,
    spent: 0,
    terrain: level.map.join('').split(''),
    sunk: new Array(GRID_W * GRID_H).fill(false),
    pieces: [],
    nextId: 0,
    undo: [],
    gridVersion: 0,
    events: [],
    eventSeq: 0,
    quiz: { ids: level.quizzes, answers: [], pending: null, correct: 0 },
    result: null,
    kaiju: null,
    lv: null,
  };
  for (const f of level.fixed) addPiece(st, f.type, f.x, f.y, f.w, f.h, { fixed: true, ...(f.fixedLake ? { fixedLake: true } : {}) });
  HANDLERS[levelId].init(st);
  return st;
}

/** Valida una construccion. Devuelve {ok, reason, cost, tiles}. */
export function canPlace(st, type, x, y) {
  const cat = CATALOG[type];
  const out = { ok: false, reason: '', cost: cat ? cat.cost : 0, tiles: [] };
  if (!cat || !st.level.pieces.includes(type)) {
    out.reason = 'Pieza no disponible en este nivel';
    return out;
  }
  if (st.phase === 'ended') {
    out.reason = 'El nivel terminó';
    return out;
  }
  for (let j = 0; j < cat.h; j++) for (let i = 0; i < cat.w; i++) out.tiles.push({ x: x + i, y: y + j });
  if (!out.tiles.every((t) => inBounds(t.x, t.y))) {
    out.reason = 'Fuera de la grilla';
    return out;
  }
  if (SINGLE.has(type) && st.pieces.some((p) => p.type === type && !p.fixed)) {
    out.reason = 'Ya construiste esta pieza';
    return out;
  }
  for (const t of out.tiles) {
    const occ = pieceAt(st, t.x, t.y);
    if (occ && !(occ.type === 'bebedero' && type === 'corral')) {
      out.reason = 'Casilla ocupada';
      return out;
    }
    if (!cat.on.includes(terrainAt(st, t.x, t.y))) {
      out.reason = type === 'lago' ? 'El lago solo va en la zona excavable' : 'Terreno no apto';
      return out;
    }
  }
  const extra = HANDLERS[st.levelId].canPlace(st, type, x, y);
  if (extra) {
    out.reason = extra;
    return out;
  }
  if (st.spent + cat.cost > st.budget) {
    out.reason = 'Presupuesto insuficiente';
    return out;
  }
  out.ok = true;
  return out;
}

function finish(st, win, reason) {
  const lv = st.level;
  const h = HANDLERS[st.levelId];
  const ob = h.objectives(st);
  const stars = starsFrom(win, ob.obj2, ob.obj3);
  const T = round2(h.tScore(st));
  const res = {
    win,
    reason: reason || '',
    stars,
    objectives: [win, win && ob.obj2, win && ob.obj2 && ob.obj3],
    raw: { obj2: ob.obj2, obj3: ob.obj3 },
    G: st.spent,
    B: lv.budget,
    T,
    c: st.quiz.correct,
    score: null,
  };
  if (win) {
    res.score = computeScore({ B: lv.budget, G: st.spent, Gstar: lv.gStar, Tp: lv.tp, T, Tstar: lv.tStar, d: ob.d, c: st.quiz.correct });
  }
  st.result = res;
  st.phase = 'ended';
}

function askQuiz(st, slot) {
  st.quiz.pending = { slot, id: st.quiz.ids[slot] };
}

/** Despacha una accion del jugador. Devuelve {ok, reason?}. */
export function dispatch(st, a) {
  switch (a.type) {
    case 'place': {
      const c = canPlace(st, a.piece, a.x, a.y);
      if (!c.ok) return { ok: false, reason: c.reason };
      const cat = CATALOG[a.piece];
      const p = addPiece(st, a.piece, a.x, a.y, cat.w, cat.h);
      st.spent += cat.cost;
      if (st.phase === 'plan') st.undo.push(p.id);
      return { ok: true, piece: p };
    }
    case 'undo': {
      if (st.phase !== 'plan') return { ok: false, reason: 'Solo se puede deshacer en la planificación' };
      const id = st.undo.pop();
      if (id === undefined) return { ok: false, reason: 'Nada que deshacer' };
      const i = st.pieces.findIndex((p) => p.id === id);
      const p = st.pieces[i];
      st.spent -= CATALOG[p.type].cost;
      st.pieces.splice(i, 1);
      st.gridVersion++;
      return { ok: true };
    }
    case 'start': {
      if (st.phase !== 'plan') return { ok: false, reason: 'Ya iniciado' };
      st.phase = 'run';
      st.undo = [];
      askQuiz(st, 0);
      return { ok: true };
    }
    case 'answer': {
      const q = st.quiz.pending;
      if (!q) return { ok: false, reason: 'No hay pregunta pendiente' };
      const def = QUESTIONS[q.id];
      const correct = a.choice === def.answer;
      st.quiz.answers[q.slot] = { id: q.id, choice: a.choice, correct };
      if (correct) st.quiz.correct = clamp(st.quiz.correct + 1, 0, 2);
      st.quiz.pending = null;
      return { ok: true, correct, answer: def.answer, why: def.why };
    }
    default: {
      // el punto de saludo (nivel 4) tambien se elige en la planificacion
      const setup = a.type === 'saludo' && st.phase !== 'ended';
      if (!setup && (st.phase !== 'run' || st.quiz.pending)) return { ok: false, reason: 'Disponible mientras corre la simulación' };
      return HANDLERS[st.levelId].action(st, a);
    }
  }
}

/** Avanza `dt` segundos (por defecto un paso fijo). No hace nada en pausa por quiz ni fuera de "run". */
export function step(st, dt = TICK) {
  if (st.phase !== 'run' || st.quiz.pending) return;
  st.t += dt;
  const h = HANDLERS[st.levelId];
  h.step(st, dt);
  updateHappiness(st, dt);
  if (st.lv.win) return finish(st, true, '');
  if (st.lv.fail) return finish(st, false, st.lv.fail);
  if (st.t > 600) return finish(st, false, 'Se acabó el tiempo.');
  if (!st.quiz.answers[1] && !st.quiz.pending && st.t >= st.level.quizAt) askQuiz(st, 1);
}

function updateHappiness(st, dt) {
  const k = st.kaiju;
  let d = 0;
  if (k.resting) d += 0.4;
  if (k.T >= 70) d -= 0.6;
  if (st.lv.silo !== undefined && st.lv.silo <= 0) d -= 0.8;
  k.happy = clamp(k.happy + d * dt, 0, 100);
}

/** true si la accion contextual del nivel (llamar, convoy, evacuar) esta disponible ahora. */
export const canDo = (st, type) => st.phase === 'run' && !st.quiz.pending && HANDLERS[st.levelId].can(st, type) === null;
export const meters = (st) => HANDLERS[st.levelId].meters(st);
export const alerts = (st) => HANDLERS[st.levelId].alerts(st);
export const previewPath = (st) => HANDLERS[st.levelId].preview(st);

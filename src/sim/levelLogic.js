// Logica propia de cada nivel del Mundo 1. Sin DOM. Cada manejador implementa:
//   init(st)            estado inicial del kaiju y de `st.lv`
//   step(st, dt)        un paso de simulacion (solo en fase "run")
//   canPlace(st,t,x,y)  regla extra de construccion -> texto de error o null
//   action(st, a)       acciones propias del nivel -> {ok, reason?}
//   objectives(st)      {obj2, obj3, d}
//   tScore(st)          tiempo usado por la formula de puntuacion
//   meters(st)          valores para el HUD
//   alerts(st)          avisos con icono + texto + severidad
//   preview(st)         ruta prevista (fase de planificacion)
import { Q, F_LAKE, WARN, CRIT } from './config.js';
import { loadTerrain, loadBones, tempRate, clamp } from './physics.js';
import { findPath, idx } from './grid.js';
import { pieceAt, covers, firstOf, tilesOf, terrainAt, tileOf, emit, advance, setPath, round2 } from './world.js';

const effect = (st, key) => emit(st, { type: 'effect', key });
const manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/* ------------------------------------------------------------------ Nivel 1 */
// Estirones de la cria (escala respecto a un T-Rex): 0,25 -> 0,5 -> 1,0
const L1_S = [0.25, 0.5, 1];

function l1Cost(st) {
  return (x, y) => {
    const p = pieceAt(st, x, y);
    if (p && (p.type === 'casa' || p.type === 'cerca')) return Infinity;
    if (p && (p.type === 'camino' || p.type === 'corral')) return 1;
    const t = terrainAt(st, x, y);
    return t === 'H' ? 5 : 3;
  };
}

function l1PathToWater(st, from) {
  const beb = st.pieces.find((p) => p.type === 'bebedero');
  return findPath(from, (x, y) => x === beb.x && y === beb.y, l1Cost(st));
}

const L1 = {
  init(st) {
    st.kaiju = { x: 2.5, y: 7.5, s: L1_S[0], f: 0, T: 40, happy: 60, mode: 'wander', path: null, pi: 0, timer: 0, face: 1, resting: false };
    st.lv = { huertoHit: false, inCorral: false, tEnter: null, called: false, estiron: 0 };
  },
  step(st, dt) {
    const P = st.level.params;
    const k = st.kaiju;
    const L = st.lv;
    // estirones (anticipados en el HUD)
    const e = P.estirones;
    let base = L1_S[0];
    let target = L1_S[0];
    let frac = 0;
    for (let i = 0; i < e.length; i++) {
      if (st.t >= e[i]) {
        base = L1_S[i];
        target = L1_S[i + 1];
        frac = clamp((st.t - e[i]) / 2, 0, 1);
        if (L.estiron < i + 1) {
          L.estiron = i + 1;
          emit(st, { type: 'estiron', n: i + 1 });
        }
      }
    }
    k.s = base + (target - base) * frac;

    const tile = tileOf(k);
    if (terrainAt(st, tile.x, tile.y) === 'H' && !L.huertoHit) {
      L.huertoHit = true;
      emit(st, { type: 'alert', text: 'HUERTO PISOTEADO' });
    }
    const corral = firstOf(st, 'corral');
    if (corral && !L.inCorral && covers(corral, tile.x, tile.y)) {
      L.inCorral = true;
      L.tEnter = round2(st.t);
      effect(st, 'corral');
    }
    k.resting = false;
    switch (k.mode) {
      case 'wander': {
        if (!k.path) {
          const path = findPath(tile, (x, y) => terrainAt(st, x, y) === 'H', l1Cost(st));
          if (!path) k.mode = 'toRoad';
          else setPath(k, path);
        }
        advance(k, dt, P.wander);
        const t2 = tileOf(k);
        if (terrainAt(st, t2.x, t2.y) === 'H') {
          k.mode = 'eatHuerto';
          k.timer = 0;
          k.path = null;
        }
        break;
      }
      case 'eatHuerto':
        k.timer += dt;
        if (k.timer >= P.eatHuerto) {
          k.mode = 'toRoad';
          k.path = null;
        }
        break;
      case 'toRoad': {
        if (!k.path) setPath(k, findPath(tile, (x, y) => terrainAt(st, x, y) === 'R', l1Cost(st)));
        advance(k, dt, P.toRoad);
        if (terrainAt(st, Math.floor(k.x), Math.floor(k.y)) === 'R') {
          st.lv.fail = 'Bombo escapó al camino exterior.';
        }
        break;
      }
      case 'toCorral': {
        if (!k.path || k.pathVersion !== st.gridVersion) {
          setPath(k, l1PathToWater(st, tile));
          k.pathVersion = st.gridVersion;
        }
        const arrived = advance(k, dt, P.called);
        if (arrived) {
          k.mode = 'drink';
          k.timer = 0;
        }
        break;
      }
      case 'drink':
        k.timer += dt;
        k.resting = true;
        if (k.timer >= P.drink) {
          k.mode = 'rest';
          k.timer = 0;
        }
        break;
      case 'rest':
        k.timer += dt;
        k.resting = true;
        if (k.timer >= P.rest) st.lv.win = true;
        break;
      default:
    }
  },
  canPlace(st, type, x, y) {
    if (type === 'corral') {
      const beb = st.pieces.find((p) => p.type === 'bebedero');
      const probe = { x, y, w: 2, h: 3 };
      if (!covers(probe, beb.x, beb.y)) return 'El corral debe incluir el bebedero';
    }
    return null;
  },
  can(st, type) {
    if (type !== 'call') return 'Acción desconocida';
    if (!firstOf(st, 'corral')) return 'Primero construye SU CORRAL';
    if (!['wander', 'eatHuerto', 'toRoad'].includes(st.kaiju.mode)) return 'Bombo ya va hacia el corral';
    return null;
  },
  action(st, a) {
    const why = this.can(st, a.type);
    if (why) return { ok: false, reason: why };
    const k = st.kaiju;
    k.mode = 'toCorral';
    k.path = null;
    st.lv.called = true;
    return { ok: true };
  },
  objectives(st) {
    return { obj2: !st.lv.huertoHit, obj3: st.lv.tEnter !== null && st.lv.tEnter < st.level.params.estirones[1], d: !st.lv.huertoHit };
  },
  tScore: (st) => st.t,
  meters(st) {
    const k = st.kaiju;
    return { soporte: { rt: loadTerrain(k.s, 0, Q.grass), rh: loadBones(k.s, 0), s: k.s, forecast: false }, felicidad: k.happy };
  },
  alerts(st) {
    const out = [];
    const L = st.lv;
    if (st.phase === 'plan') {
      const path = firstOf(st, 'corral') ? l1PathToWater(st, tileOf(st.kaiju)) : null;
      if (!path) out.push({ level: 'info', icon: 'i', text: 'Construye SU CORRAL con el bebedero adentro' });
      else if (path.some((t) => terrainAt(st, t.x, t.y) === 'H')) out.push({ level: 'warn', icon: '!', text: 'La ruta prevista pisa el huerto: traza un camino' });
      else out.push({ level: 'info', icon: 'i', text: 'Ruta prevista sin pisar el huerto: llámalo al iniciar' });
      return out;
    }
    if (L.huertoHit) out.push({ level: 'crit', icon: '!', text: 'HUERTO PISOTEADO: pierdes la 2.ª estrella' });
    else if (st.kaiju.mode === 'wander' && st.phase === 'run') out.push({ level: 'warn', icon: '!', text: 'Bombo va hacia el huerto: llámalo' });
    const next = st.level.params.estirones.find((e) => e > st.t);
    if (next !== undefined && st.phase === 'run') out.push({ level: 'info', icon: 'i', text: `Próximo estirón en ${Math.ceil(next - st.t)} s` });
    else if (st.phase === 'run') out.push({ level: 'info', icon: 'i', text: 'Bombo bebe y descansa en el corral' });
    return out;
  },
  preview(st) {
    const corral = firstOf(st, 'corral');
    if (!corral) return null;
    return l1PathToWater(st, tileOf(st.kaiju));
  },
};

/* ------------------------------------------------------------------ Nivel 2 */
function surfaceAt(st, x, y) {
  const p = pieceAt(st, x, y);
  if (p && p.type === 'lago') return 'lake';
  if (p && p.type === 'piso') return 'slab';
  if (terrainAt(st, x, y) === 'm') return st.sunk[idx(x, y)] ? 'sunk' : 'mud';
  return 'grass';
}

function l2Cost(st) {
  return (x, y) => {
    switch (surfaceAt(st, x, y)) {
      case 'lake':
      case 'slab':
        return 1;
      case 'mud':
        return 6;
      case 'sunk':
        return 9;
      default:
        return 2;
    }
  };
}

function l2PathToLake(st, from) {
  if (!firstOf(st, 'lago')) return null;
  return findPath(from, (x, y) => surfaceAt(st, x, y) === 'lake', l2Cost(st));
}

const L2 = {
  init(st) {
    st.kaiju = { x: 2.5, y: 6.5, s: 1, f: 0, T: 40, happy: 60, mode: 'walk', path: null, pi: 0, timer: 0, face: 1, resting: false };
    st.lv = { sunk: 0, critRun: 0, critBone: 0, lakeRun: 0, inLake: false, slabSeen: false, lakeSeen: false };
  },
  step(st, dt) {
    const P = st.level.params;
    const k = st.kaiju;
    const L = st.lv;
    k.s = 1 + (P.sFinal - 1) * clamp(st.t / P.stretch, 0, 1);
    const tile = tileOf(k);
    const surf = surfaceAt(st, tile.x, tile.y);
    L.inLake = surf === 'lake';
    k.f = L.inLake ? F_LAKE : 0;
    const q = Q[surf];
    const rt = loadTerrain(k.s, k.f, q);
    const rh = loadBones(k.s, k.f);

    if (surf === 'mud' && rt > CRIT) {
      st.sunk[idx(tile.x, tile.y)] = true;
      L.sunk++;
      emit(st, { type: 'alert', text: 'CASILLA HUNDIDA', x: tile.x, y: tile.y });
    }
    if (surf === 'slab' && !L.slabSeen) {
      L.slabSeen = true;
      effect(st, 'piso');
    }
    if (surf === 'lake' && !L.lakeSeen) {
      L.lakeSeen = true;
      effect(st, 'lago');
    }

    // movimiento hacia el lago
    if (!L.inLake) {
      if (!k.path || k.pathVersion !== st.gridVersion) {
        setPath(k, l2PathToLake(st, tile));
        k.pathVersion = st.gridVersion;
      }
      const slowed = surfaceAt(st, tile.x, tile.y) === 'sunk';
      advance(k, dt, slowed ? P.sunkSpeed : P.speed);
    }
    k.resting = L.inLake;

    // sobrecarga critica y victoria por 20 s en el lago
    const crit = rt > CRIT || rh > CRIT;
    L.critRun = crit ? L.critRun + dt : 0;
    if (rh > CRIT) L.critBone += dt;
    L.lakeRun = L.inLake && rt <= WARN && rh <= WARN ? L.lakeRun + dt : 0;
    L.rt = rt;
    L.rh = rh;
    if (L.lakeRun >= P.lakeSeconds) L.win = true;
    else if (L.critRun >= P.critSeconds) L.fail = 'Los huesos aguantaron 20 s seguidos con carga crítica.';
  },
  canPlace(st, type, x, y) {
    if (type === 'piso') {
      if (st.sunk[idx(x, y)]) return 'Casilla hundida';
    }
    return null;
  },
  can: () => 'Acción desconocida',
  action: () => ({ ok: false, reason: 'Acción desconocida' }),
  objectives(st) {
    const noSunk = st.lv.sunk === 0;
    return { obj2: noSunk, obj3: noSunk && st.lv.critBone <= st.level.params.boneBudget, d: noSunk };
  },
  tScore: (st) => st.t,
  meters(st) {
    const k = st.kaiju;
    const L = st.lv;
    if (st.phase === 'plan') {
      return { soporte: { rt: loadTerrain(st.level.params.sFinal, 0, Q.grass), rh: loadBones(st.level.params.sFinal, 0), s: st.level.params.sFinal, forecast: true }, felicidad: k.happy };
    }
    return { soporte: { rt: L.rt ?? 0, rh: L.rh ?? 0, s: k.s, forecast: false }, felicidad: k.happy };
  },
  alerts(st) {
    const out = [];
    const L = st.lv;
    const sFinal = st.level.params.sFinal;
    if (st.phase === 'plan') {
      const path = l2PathToLake(st, tileOf(st.kaiju));
      if (!path) out.push({ level: 'info', icon: 'i', text: `Estirón a escala ${sFinal}: excava SU LAGO en la zona excavable` });
      else if (path.some((t) => surfaceAt(st, t.x, t.y) === 'mud')) out.push({ level: 'warn', icon: '!', text: 'La ruta pisa barro sin losa: se hundirá' });
      else out.push({ level: 'info', icon: 'i', text: 'Ruta con losas hasta el lago: inicia cuando quieras' });
      return out;
    }
    if (L.sunk > 0) out.push({ level: 'crit', icon: '!', text: `CASILLA HUNDIDA (${L.sunk}): pierdes la 2.ª estrella` });
    if ((L.rh ?? 0) > CRIT) out.push({ level: 'crit', icon: '!', text: `HUESOS EN SOBRECARGA CRÍTICA · ${Math.ceil(L.critRun)} s` });
    else if ((L.rt ?? 0) > CRIT) out.push({ level: 'crit', icon: '!', text: 'TERRENO EN SOBRECARGA CRÍTICA' });
    if (!out.length) {
      const P = st.level.params;
      out.push({ level: 'info', icon: 'i', text: L.inLake ? `En el lago: ${Math.floor(L.lakeRun)} de ${P.lakeSeconds} s con ambas cargas ≤ 1` : 'Bombo camina hacia el lago' });
    }
    return out;
  },
  preview(st) {
    return l2PathToLake(st, tileOf(st.kaiju));
  },
};

/** Tabla de pronostico del nivel 2 (escala final): carga del terreno segun superficie. */
export function forecastTable(st) {
  const s = st.level.params?.sFinal ?? 10;
  return [
    { key: 'mud', label: 'BARRO', q: Q.mud, rt: loadTerrain(s, 0, Q.mud), rh: loadBones(s, 0) },
    { key: 'grass', label: 'PASTO', q: Q.grass, rt: loadTerrain(s, 0, Q.grass), rh: loadBones(s, 0) },
    { key: 'slab', label: 'LOSA', q: Q.slab, rt: loadTerrain(s, 0, Q.slab), rh: loadBones(s, 0) },
    { key: 'lake', label: 'LAGO', q: Q.lake, rt: loadTerrain(s, F_LAKE, Q.lake), rh: loadBones(s, F_LAKE) },
  ];
}

/* ------------------------------------------------------------------ Nivel 3 */
const isRoad = (st, x, y) => terrainAt(st, x, y) === 'r' || (pieceAt(st, x, y)?.type === 'camino');

function entryTile(st) {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 6; x++) if (terrainAt(st, x, y) === 'r') return { x, y };
  return null;
}

/** Ruta de los camiones: de la entrada por tramos de camino hasta una casilla pegada al comedero. */
export function truckRoute(st, from) {
  const ced = firstOf(st, 'comedero');
  if (!ced) return null;
  const adj = (x, y) => {
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) if (covers(ced, x + dx, y + dy)) return true;
    return false;
  };
  const start = from || entryTile(st);
  if (!start) return null;
  return findPath(start, adj, (x, y) => (isRoad(st, x, y) ? 1 : Infinity));
}

function l3Env(st, tile) {
  const duch = firstOf(st, 'duchita');
  if (duch && manhattan(tile, duch) <= 1) return 'shower';
  const lake = firstOf(st, 'lago');
  if (lake && covers(lake, tile.x, tile.y)) return 'lake';
  return 'air';
}

const l3Cost = () => 1;

function coolSpot(st, tile) {
  const lake = firstOf(st, 'lago');
  const duch = firstOf(st, 'duchita');
  let best = null;
  const tryGoal = (goalFn) => {
    const path = findPath(tile, goalFn, l3Cost);
    if (path && (!best || path.length < best.length)) best = path;
  };
  tryGoal((x, y) => covers(lake, x, y));
  if (duch) tryGoal((x, y) => x === duch.x && y === duch.y);
  return best;
}

const L3 = {
  init(st) {
    const P = st.level.params;
    st.kaiju = { x: 1.5, y: 7.5, s: 10, f: 0, T: P.tStart, happy: 60, mode: 'cool', path: null, pi: 0, timer: 0, face: 1, resting: true };
    st.lv = {
      silo: P.siloStart,
      delivered: 0,
      convoysLeft: P.convoys,
      trucks: [],
      truckSeq: 0,
      waitSec: 0,
      emptySec: 0,
      emptyRun: 0,
      hotRun: 0,
      tLast: null,
      ateSeen: false,
      showerSeen: false,
      env: 'lake',
    };
  },
  step(st, dt) {
    const P = st.level.params;
    const k = st.kaiju;
    const L = st.lv;

    // silo: demanda continua de 10 M kcal por dia simulado (GDD 6.3)
    L.silo -= (P.demandPerDay / P.day) * dt;
    if (L.silo <= 1e-9) {
      L.silo = 0;
      L.emptySec += dt;
      L.emptyRun += dt;
    } else L.emptyRun = 0;

    // camiones
    const keep = [];
    for (const tr of L.trucks) {
      if (tr.phase === 'trip') {
        tr.timer -= dt;
        if (tr.timer <= 0) {
          const e = entryTile(st);
          tr.phase = 'road';
          tr.x = e.x + 0.5;
          tr.y = e.y + 0.5;
          tr.path = null;
          tr.pathVersion = -1;
        }
        keep.push(tr);
        continue;
      }
      if (!tr.path || tr.pathVersion !== st.gridVersion) {
        setPath(tr, truckRoute(st, tileOf(tr)));
        tr.pathVersion = st.gridVersion;
      }
      if (!tr.path) {
        L.waitSec += dt; // sin ruta al comedero
        keep.push(tr);
        continue;
      }
      const arrived = advance(tr, dt, P.truckSpeed);
      if (arrived) {
        if (L.silo + P.truckMillion <= P.siloCap + 1e-9) {
          L.silo += P.truckMillion;
          L.delivered += P.truckMillion;
          L.tLast = round2(st.t);
          continue; // descargado
        }
        L.waitSec += dt; // silo lleno: espera
      }
      keep.push(tr);
    }
    L.trucks = keep;

    // Bombo: alterna entre comer y enfriarse (lago o duchita)
    const tile = tileOf(k);
    const env = l3Env(st, tile);
    L.env = env;
    k.T = clamp(k.T + tempRate(k.s, env, k.mode === 'eat') * dt, P.tMin, 100);
    if (env === 'shower' && !L.showerSeen) {
      L.showerSeen = true;
      effect(st, 'duchita');
    }
    const ced = firstOf(st, 'comedero');
    k.resting = false;
    switch (k.mode) {
      case 'cool':
        k.resting = true;
        if (k.T <= P.tCool && ced) {
          k.mode = 'goFeed';
          k.path = null;
        }
        break;
      case 'goFeed': {
        if (!ced) {
          k.mode = 'cool';
          break;
        }
        if (!k.path) {
          const duch = firstOf(st, 'duchita');
          const spot = duch ? tilesOf(ced).reduce((a, b) => (manhattan(b, duch) < manhattan(a, duch) ? b : a)) : null;
          setPath(k, findPath(tile, (x, y) => (spot ? x === spot.x && y === spot.y : covers(ced, x, y)), l3Cost));
        }
        if (advance(k, dt, P.speed)) k.mode = 'eat';
        break;
      }
      case 'eat':
        if (!L.ateSeen) {
          L.ateSeen = true;
          effect(st, 'comedero');
        }
        k.resting = k.T < P.tHot;
        if (k.T >= P.tHot) {
          k.mode = 'goCool';
          k.path = null;
        }
        break;
      case 'goCool': {
        if (!k.path) setPath(k, coolSpot(st, tile));
        if (advance(k, dt, P.speed)) k.mode = 'cool';
        break;
      }
      default:
    }

    if (k.T >= P.failTemp) L.hotRun += dt;
    else L.hotRun = 0;
    if (L.emptyRun >= P.failSeconds) L.fail = 'El silo estuvo vacío 20 s seguidos: Bombo pasó hambre.';
    else if (L.hotRun >= P.failSeconds) L.fail = 'Bombo pasó 20 s seguidos con la temperatura en 90 o más.';
    else if (st.t >= P.day) {
      if (L.delivered + 1e-9 >= P.needM && k.T < P.endTemp) L.win = true;
      else if (L.delivered + 1e-9 < P.needM) L.fail = 'Terminó el día sin entregar los 10 M kcal.';
      else L.fail = 'El día terminó con la temperatura en 80 o más.';
    }
  },
  canPlace: () => null,
  can(st, type) {
    if (type !== 'convoy') return 'Acción desconocida';
    if (st.lv.convoysLeft <= 0) return 'No quedan convoyes';
    return null;
  },
  action(st, a) {
    const P = st.level.params;
    const why = this.can(st, a.type);
    if (why) return { ok: false, reason: why };
    st.lv.convoysLeft--;
    for (let i = 0; i < P.trucksPerConvoy; i++) {
      st.lv.trucks.push({ id: ++st.lv.truckSeq, phase: 'trip', timer: P.trip + i * P.truckGap, x: 0, y: 0, path: null, pi: 0, face: -1 });
    }
    return { ok: true };
  },
  objectives(st) {
    const noEmpty = st.lv.emptySec === 0;
    return { obj2: noEmpty, obj3: noEmpty && st.lv.waitSec === 0, d: true };
  },
  tScore: (st) => st.lv.tLast ?? st.level.params.day,
  meters(st) {
    const P = st.level.params;
    const L = st.lv;
    const rate = P.demandPerDay / P.day;
    return {
      temperatura: st.kaiju.T,
      hambre: { silo: L.silo, cap: P.siloCap, autonomy: L.silo / rate, delivered: L.delivered, need: P.needM },
      felicidad: st.kaiju.happy,
    };
  },
  alerts(st) {
    const out = [];
    const P = st.level.params;
    const L = st.lv;
    if (st.phase === 'plan') {
      if (!firstOf(st, 'comedero')) out.push({ level: 'info', icon: 'i', text: 'Construye SU COMEDERO tocando el camino (ENTRADA)' });
      else if (!truckRoute(st)) out.push({ level: 'warn', icon: '!', text: 'Sin camino hasta el comedero: los camiones no descargan' });
      else if (!firstOf(st, 'duchita')) out.push({ level: 'info', icon: 'i', text: 'Pega SU DUCHITA al comedero: Bombo come y se enfría a la vez' });
      else out.push({ level: 'info', icon: 'i', text: 'Listo: inicia y despacha convoyes cuando baje el silo' });
      return out;
    }
    if (L.silo <= 0) out.push({ level: 'crit', icon: '!', text: `SILO VACÍO · ${Math.ceil(L.emptyRun)} s` });
    else if (L.silo / (P.demandPerDay / P.day) < 12) out.push({ level: 'warn', icon: '!', text: 'SILO CASI VACÍO: despacha un convoy' });
    if (st.kaiju.T >= P.failTemp) out.push({ level: 'crit', icon: '!', text: `TEMPERATURA CRÍTICA · ${Math.ceil(L.hotRun)} s` });
    else if (st.kaiju.T >= P.tHot - 3) out.push({ level: 'warn', icon: '!', text: 'TEMPERATURA ALTA' });
    if (L.waitSec > 0 && L.trucks.some((t) => t.phase === 'road')) out.push({ level: 'warn', icon: '!', text: 'CAMIÓN EN ESPERA' });
    if (!out.length) out.push({ level: 'info', icon: 'i', text: `Día ${Math.floor(st.t)} de ${P.day} s · convoyes restantes: ${L.convoysLeft}` });
    return out;
  },
  preview: () => null,
};

/* ------------------------------------------------------------------ Nivel 4 */
const BOMBO_C = { x: 3.0, y: 4.0 };

/** Centro (en casillas) de Bombo: su cuerpo ocupa 2x2. */
export const bomboCenter = () => BOMBO_C;

/** Arco de la cola: sector centrado en la direccion opuesta al punto de saludo. */
export function arcContains(st, S, px, py) {
  const P = st.level.params;
  const th = Math.atan2(BOMBO_C.y - (S.y + 0.5), BOMBO_C.x - (S.x + 0.5));
  const dx = px - BOMBO_C.x;
  const dy = py - BOMBO_C.y;
  if (Math.hypot(dx, dy) > P.arcRadius) return false;
  let a = Math.atan2(dy, dx) - th;
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return Math.abs(a) <= (P.arcHalfDeg * Math.PI) / 180;
}

export function arcTiles(st, S = st.lv.saludo) {
  const out = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 6; x++) {
      const p = pieceAt(st, x, y);
      if (p && p.type === 'bombo') continue;
      if (arcContains(st, S, x + 0.5, y + 0.5)) out.push({ x, y });
    }
  }
  return out;
}

const STRUCTS = ['casa', 'granero', 'cerca'];

/** Pronostico del arco: estructuras y personas que quedarian dentro. */
export function forecastArc(st) {
  const S = st.lv.saludo;
  const structs = [];
  for (const key of STRUCTS) {
    const p = firstOf(st, key);
    if (!p || p.lost) continue;
    if (tilesOf(p).some((t) => arcContains(st, S, t.x + 0.5, t.y + 0.5))) structs.push(key);
  }
  const exposed = st.lv.people.filter((m) => m.mode !== 'in' && arcContains(st, S, m.x, m.y)).map((m) => m.id);
  return { structs, exposed, tiles: arcTiles(st, S) };
}

function personCost(st) {
  return (x, y) => {
    const p = pieceAt(st, x, y);
    if (p) {
      if (p.type === 'camino' || p.type === 'bunker') return 1;
      return Infinity;
    }
    return 2.4; // 1,2 / 0,5: caminar por el pasto cuesta mas que por camino
  };
}

function personRoute(st, from) {
  const b = firstOf(st, 'bunker');
  if (!b) return null;
  return findPath(from, (x, y) => covers(b, x, y), personCost(st));
}

const L4 = {
  init(st) {
    const lvl = st.level;
    st.kaiju = { x: BOMBO_C.x, y: BOMBO_C.y, s: 10, f: 0, T: 40, happy: 60, mode: 'wait', path: null, pi: 0, timer: 0, face: -1, resting: true };
    st.lv = {
      saludo: { ...lvl.saludo },
      people: lvl.people.map((p, i) => ({ id: i + 1, x: p.x + 0.5, y: p.y + 0.5, mode: 'idle', path: null, pi: 0, face: 1, pathVersion: -1 })),
      evac: false,
      tAllInside: null,
      bunkerSeen: false,
      done: false,
      swing: null,
      lost: [],
      exposed: [],
      arc: [],
    };
  },
  step(st, dt) {
    const P = st.level.params;
    const L = st.lv;
    const b = firstOf(st, 'bunker');
    for (const m of L.people) {
      if (m.mode !== 'walk') continue;
      if (!b) {
        m.mode = 'idle';
        continue;
      }
      if (!m.path || m.pathVersion !== st.gridVersion) {
        setPath(m, personRoute(st, tileOf(m)));
        m.pathVersion = st.gridVersion;
      }
      const t = tileOf(m);
      const onRoad = pieceAt(st, t.x, t.y)?.type === 'camino';
      if (advance(m, dt, onRoad ? P.walkRoad : P.walkGrass)) {
        const tt = tileOf(m);
        if (covers(b, tt.x, tt.y)) m.mode = 'in';
        else m.mode = 'idle';
      }
    }
    if (L.people.every((m) => m.mode === 'in') && L.tAllInside === null) {
      L.tAllInside = round2(st.t);
      effect(st, 'bunker');
    }
    if (st.t >= P.countdown && !L.done) {
      L.done = true;
      const fc = forecastArc(st);
      L.arc = fc.tiles;
      L.exposed = fc.exposed;
      for (const key of fc.structs) {
        firstOf(st, key).lost = true;
        L.lost.push(key);
      }
      L.swing = { from: round2(st.t), saludo: { ...L.saludo } };
      effect(st, 'carino');
      const standing = STRUCTS.filter((key) => !firstOf(st, key).lost).length;
      const outside = L.people.filter((m) => m.mode !== 'in').length;
      if (L.exposed.length > 0) L.fail = `${L.exposed.length === 1 ? 'Una persona quedó expuesta' : 'Varias personas quedaron expuestas'} dentro del arco de la cola.`;
      else if (outside > 0) L.fail = `${outside === 1 ? 'Una persona no estaba' : 'Varias personas no estaban'} a cubierto: todas deben estar dentro de TU BÚNKER al saludo.`;
      else if (standing === 0) L.fail = 'La cola se llevó las 3 estructuras.';
      else L.win = true;
    }
  },
  canPlace: () => null,
  can(st, type) {
    if (type === 'evacuate') return firstOf(st, 'bunker') ? null : 'Primero construye TU BÚNKER';
    return type === 'saludo' ? null : 'Acción desconocida';
  },
  action(st, a) {
    const L = st.lv;
    if (a.type === 'evacuate') {
      const why = this.can(st, 'evacuate');
      if (why) return { ok: false, reason: why };
      L.evac = true;
      for (const m of L.people) if (m.mode === 'idle') m.mode = 'walk';
      return { ok: true };
    }
    if (a.type === 'saludo') {
      const { x, y } = a;
      if (!(x >= 0 && y >= 0 && x < 6 && y < 8)) return { ok: false, reason: 'Fuera de la grilla' };
      const p = pieceAt(st, x, y);
      if (p && p.type !== 'camino') return { ok: false, reason: 'Elige una casilla libre' };
      L.saludo = { x, y };
      return { ok: true };
    }
    return { ok: false, reason: 'Acción desconocida' };
  },
  objectives(st) {
    const casa = firstOf(st, 'casa');
    const gr = firstOf(st, 'granero');
    const ce = firstOf(st, 'cerca');
    const obj2 = !casa.lost;
    const none = !casa.lost && !gr.lost && !ce.lost;
    return { obj2, obj3: obj2 && !gr.lost && !ce.lost, d: none };
  },
  tScore: (st) => st.lv.tAllInside ?? st.level.params.countdown,
  meters(st) {
    const fc = forecastArc(st);
    const total = STRUCTS.length + st.lv.people.length;
    const hits = fc.structs.length + fc.exposed.length;
    return { caos: { hits, total, pct: hits / total, structs: fc.structs, exposed: fc.exposed }, felicidad: st.kaiju.happy };
  },
  alerts(st) {
    const out = [];
    const L = st.lv;
    const fc = forecastArc(st);
    if (fc.exposed.length) out.push({ level: 'crit', icon: '!', text: `${fc.exposed.length} PERSONA(S) EN EL ARCO: evacúalas` });
    if (fc.structs.length) out.push({ level: 'warn', icon: '!', text: `EN EL ARCO: ${fc.structs.map((s) => s.toUpperCase()).join(', ')}` });
    const outside = L.people.filter((m) => m.mode !== 'in').length;
    if (!firstOf(st, 'bunker')) out.push({ level: 'warn', icon: '!', text: 'Construye TU BÚNKER: las 3 personas deben entrar' });
    else if (outside > 0 && !L.evac) out.push({ level: 'warn', icon: '!', text: `${outside} persona(s) fuera del búnker: pulsa EVACUAR` });
    if (st.phase === 'run') {
      const left = Math.max(0, Math.ceil(st.level.params.countdown - st.t));
      out.push({ level: left <= 10 ? 'warn' : 'info', icon: left <= 10 ? '!' : 'i', text: `Saludo en ${left} s` });
    }
    if (!out.length) out.push({ level: 'info', icon: 'i', text: 'Arco libre: mueve la bandera o evacúa' });
    return out;
  },
  preview: () => null,
};

export const HANDLERS = { 1: L1, 2: L2, 3: L3, 4: L4 };

// Consultas y utilidades sobre el estado del mundo. Sin DOM.
import { GRID_W, GRID_H } from './config.js';
import { idx, inBounds } from './grid.js';

export const tilesOf = (p) => {
  const out = [];
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) out.push({ x: p.x + i, y: p.y + j });
  return out;
};

export const covers = (p, x, y) => x >= p.x && y >= p.y && x < p.x + p.w && y < p.y + p.h;

export function pieceAt(st, x, y) {
  for (const p of st.pieces) if (covers(p, x, y)) return p;
  return null;
}

export const firstOf = (st, type) => st.pieces.find((p) => p.type === type) || null;
export const terrainAt = (st, x, y) => st.terrain[idx(x, y)];
export const tileOf = (k) => ({ x: Math.floor(k.x), y: Math.floor(k.y) });

export function addPiece(st, type, x, y, w, h, extra = {}) {
  const p = { id: ++st.nextId, type, x, y, w, h, ...extra };
  st.pieces.push(p);
  st.gridVersion++;
  return p;
}

export function emit(st, ev) {
  st.events.push({ id: ++st.eventSeq, t: round2(st.t), ...ev });
  if (st.events.length > 24) st.events.shift();
}

export const round2 = (v) => Math.round(v * 100) / 100;

/** Avanza al kaiju (o a una persona/camion) por su ruta. Devuelve true si ya llego. */
export function advance(m, dt, speed) {
  let remaining = speed * dt;
  while (remaining > 1e-9 && m.path && m.pi < m.path.length) {
    const w = m.path[m.pi];
    const tx = w.x + 0.5;
    const ty = w.y + 0.5;
    const dx = tx - m.x;
    const dy = ty - m.y;
    const d = Math.hypot(dx, dy);
    if (d > 1e-9) m.face = dx - dy >= 0 ? 1 : -1;
    if (d <= remaining) {
      m.x = tx;
      m.y = ty;
      remaining -= d;
      m.pi++;
    } else {
      m.x += (dx / d) * remaining;
      m.y += (dy / d) * remaining;
      remaining = 0;
    }
  }
  return !(m.path && m.pi < m.path.length);
}

export function setPath(m, path) {
  m.path = path;
  m.pi = path && path.length > 1 ? 1 : path ? path.length : 0;
}

export { GRID_W, GRID_H, idx, inBounds };

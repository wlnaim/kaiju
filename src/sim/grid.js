// Utilidades de grilla y busqueda de ruta deterministas. Sin DOM.
import { GRID_W, GRID_H } from './config.js';

export const idx = (x, y) => y * GRID_W + x;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;
const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/**
 * Dijkstra 4-conexo. costFn(x,y) = coste de ENTRAR a la casilla (Infinity = bloqueada).
 * goalFn(x,y) = true si la casilla es meta. Devuelve [{x,y}...] desde start (incluida) hasta la meta, o null.
 * Desempate determinista: menor distancia y luego menor indice.
 */
export function findPath(start, goalFn, costFn) {
  const n = GRID_W * GRID_H;
  const dist = new Array(n).fill(Infinity);
  const prev = new Array(n).fill(-1);
  const done = new Array(n).fill(false);
  dist[idx(start.x, start.y)] = 0;
  for (;;) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!done[i] && dist[i] < best) {
        best = dist[i];
        u = i;
      }
    }
    if (u < 0) return null;
    const ux = u % GRID_W;
    const uy = (u - ux) / GRID_W;
    if (goalFn(ux, uy)) {
      const path = [];
      for (let c = u; c !== -1; c = prev[c]) path.push({ x: c % GRID_W, y: Math.floor(c / GRID_W) });
      return path.reverse();
    }
    done[u] = true;
    for (const [dx, dy] of DIRS) {
      const vx = ux + dx;
      const vy = uy + dy;
      if (!inBounds(vx, vy)) continue;
      const v = idx(vx, vy);
      if (done[v]) continue;
      const c = costFn(vx, vy);
      if (!Number.isFinite(c)) continue;
      const nd = dist[u] + c;
      if (nd < dist[v]) {
        dist[v] = nd;
        prev[v] = u;
      }
    }
  }
}

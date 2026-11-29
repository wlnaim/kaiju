// Ley cuadrado-cubo como mecanica (GDD 6.3). Funciones puras.
import { HEAT } from './config.js';

/** Carga del terreno: Rt = s*(1-f)/q */
export const loadTerrain = (s, f, q) => (s * (1 - f)) / q;
/** Carga de los huesos: Rh = s*(1-f) */
export const loadBones = (s, f) => s * (1 - f);

/** Tendencia de temperatura por segundo: K*(h - c/s). env: 'air' | 'lake' | 'shower'; eating sube h. */
export function tempRate(s, env, eating = false) {
  return HEAT.K * ((eating ? HEAT.hEat : HEAT.h) - HEAT.c[env] / s);
}

/** Demanda diaria de kcal (en millones) para la escala s: 10 M * (s/10)^3 */
export const dailyDemandM = (s) => 10 * Math.pow(s / 10, 3);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

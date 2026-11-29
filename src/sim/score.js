// Puntuacion (GDD 8), estrellas y fichas (GDD 9). Funciones puras.
import { SCORE, FICHAS } from './config.js';
import { clamp } from './physics.js';

export const lim = (x) => clamp(x, 0, 1);

/** eB = lim((B-G)/(B-G*)) ; si B == G* (sin margen) se premia no excederse. */
export function efficiencyBudget(B, G, Gstar) {
  const den = B - Gstar;
  if (den <= 0) return G <= B ? 1 : 0;
  return lim((B - G) / den);
}

/** eT = lim((Tp-T)/(Tp-T*)) */
export function efficiencyTime(Tp, T, Tstar) {
  const den = Tp - Tstar;
  if (den <= 0) return T <= Tp ? 1 : 0;
  return lim((Tp - T) / den);
}

export function rankOf(P) {
  for (const r of SCORE.ranks) if (P >= r.min) return r.rank;
  return 'B';
}

/**
 * P = round(1000*(1+0,20*eB)*(1+0,15*eT)*(1+0,15*d)*(1+0,04*c))
 * @returns {{P:number, rank:string, eB:number, eT:number, d:number, c:number}}
 */
export function computeScore({ B, G, Gstar, Tp, T, Tstar, d, c }) {
  const eB = efficiencyBudget(B, G, Gstar);
  const eT = efficiencyTime(Tp, T, Tstar);
  const dd = d ? 1 : 0;
  const cc = clamp(c, 0, 2);
  const P = Math.round(
    SCORE.base *
      (1 + SCORE.wB * eB) *
      (1 + SCORE.wT * eT) *
      (1 + SCORE.wD * dd) *
      (1 + SCORE.wC * cc),
  );
  return { P, rank: rankOf(P), eB, eT, d: dd, c: cc };
}

/** Estrellas: 1 por la victoria; la 2.a y la 3.a son acumulativas. */
export function starsFrom(win, obj2, obj3) {
  if (!win) return 0;
  if (!obj2) return 1;
  return obj3 ? 3 : 2;
}

/**
 * Fichas por victoria: 20; +80 en la primera victoria del nivel; +20 por cada estrella
 * nueva por encima de la primera (la primera ya esta pagada por la victoria).
 * Primera victoria con 3 estrellas = 20 + 80 + 40 = 140.
 */
export function fichasForWin(prevStars, stars) {
  const first = prevStars === 0;
  const base = Math.max(prevStars, 1);
  const newStars = Math.max(0, stars - base);
  return FICHAS.win + (first ? FICHAS.firstWin : 0) + FICHAS.perStar * newStars;
}

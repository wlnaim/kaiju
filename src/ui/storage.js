// Persistencia del progreso en localStorage (clave unica versionada). El juego funciona sin ella.
import { fichasForWin } from '../sim/score.js';

const KEY = 'ctk.proto.v1';

const fresh = () => ({ v: 1, character: null, unlocked: 1, fichas: 0, levels: {}, seen: {} });

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return fresh();
    const p = JSON.parse(raw);
    if (!p || p.v !== 1) return fresh();
    return { ...fresh(), ...p };
  } catch {
    return fresh();
  }
}

export function save(profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* sin almacenamiento: el juego sigue sin recordar el progreso */
  }
}

export const levelRecord = (profile, id) => profile.levels[id] || { stars: 0, best: 0, rank: '' };

/**
 * Registra una victoria: estrellas (maximo historico), mejor puntaje, fichas y desbloqueo del siguiente nivel.
 * Devuelve el resumen para mostrar en el resultado.
 */
export function recordWin(profile, levelId, result, lastLevelId) {
  const prev = levelRecord(profile, levelId);
  const fichas = fichasForWin(prev.stars, result.stars);
  const newBest = result.score.P > prev.best;
  profile.levels[levelId] = {
    stars: Math.max(prev.stars, result.stars),
    best: Math.max(prev.best, result.score.P),
    rank: newBest ? result.score.rank : prev.rank || result.score.rank,
  };
  profile.fichas += fichas;
  if (levelId < lastLevelId) profile.unlocked = Math.max(profile.unlocked, levelId + 1);
  save(profile);
  return { fichas, newBest, prevStars: prev.stars, firstWin: prev.stars === 0 };
}

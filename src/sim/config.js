// Constantes de la simulacion (GDD 6.3, 7.1, 8, 9). Sin DOM.

export const TICK = 0.05; // paso fijo de simulacion (s)
export const GRID_W = 6;
export const GRID_H = 8;

// Capacidad de carga q por tipo de superficie (GDD 6.3; barro 4, pasto 8, losa 12)
export const Q = { mud: 4, grass: 8, slab: 12, lake: 8, sunk: 2 };
export const F_LAKE = 0.93; // fraccion del peso que sostiene el agua del lago

export const WARN = 1.0; // indice > 1 = sobrecarga
export const CRIT = 1.5; // indice > 1,5 = sobrecarga critica

// Temperatura: tendencia = K * (h - c/s)  (GDD 6.3: calor por kilo frente a enfriamiento por superficie).
// Mientras come, Bombo produce mas calor por kilo (hEat).
export const HEAT = { K: 4, h: 0.3, hEat: 0.5, c: { air: 1, lake: 8, shower: 12 } };

// Catalogo de construccion (GDD 7.1, Pradera) + 5 por tramo de camino
export const CATALOG = {
  corral: { name: 'SU CORRAL', cost: 30, w: 2, h: 3, on: ['.'], blurb: 'Cerca de 2x3 que contiene el bebedero' },
  piso: { name: 'SU PISO', cost: 10, w: 1, h: 1, on: ['.', 'm'], blurb: 'Losa: sube la capacidad q del terreno', perUnit: true },
  lago: { name: 'SU LAGO', cost: 40, w: 2, h: 2, on: ['d'], blurb: 'El agua sostiene el 93 % del peso' },
  duchita: { name: 'SU DUCHITA', cost: 25, w: 1, h: 1, on: ['.'], blurb: 'Aspersores y lodo: enfria a su alrededor' },
  comedero: { name: 'SU COMEDERO', cost: 40, w: 2, h: 2, on: ['.'], blurb: 'Silo y comedero: los camiones descargan aqui' },
  bunker: { name: 'TU BÚNKER', cost: 45, w: 2, h: 2, on: ['.'], blurb: 'Refugio de concreto para las personas' },
  camino: { name: 'CAMINO', cost: 5, w: 1, h: 1, on: ['.'], blurb: 'Tramo de camino (5 por tramo)' },
};

// Cintas rojas del GDD seccion 11 (dato corto) que acompanan al titulo grande (Pilar 3)
export const EFFECTS = {
  corral: { title: 'SU CORRAL', ribbon: 'x1.000 MÁS PESADO · 8.000 T' },
  piso: { title: 'SU PISO', ribbon: 'CARGA ÓSEA x10 SOBRE EL LÍMITE' },
  lago: { title: 'SU LAGO', ribbon: 'FLOTABILIDAD: COMO LA BALLENA AZUL' },
  duchita: { title: 'SU DUCHITA', ribbon: 'CALIENTE COMO UN HORNO · 10x MENOS PIEL/KG' },
  comedero: { title: 'SU COMEDERO', ribbon: '~10 MILLONES DE KCAL AL DÍA' },
  bunker: { title: 'TU BÚNKER', ribbon: 'CONCRETO REFORZADO · PUERTA DE ACERO' },
  carino: { title: 'SU CARIÑO', ribbon: 'COLA ≈ 1.000 AUTOS' },
};

// Puntuacion (GDD 8)
export const SCORE = {
  base: 1000,
  wB: 0.2,
  wT: 0.15,
  wD: 0.15,
  wC: 0.04,
  ranks: [
    { rank: 'S', min: 1500 },
    { rank: 'A', min: 1250 },
    { rank: 'B', min: 1000 },
  ],
};

// Economia (GDD 9)
export const FICHAS = { win: 20, firstWin: 80, perStar: 20 };

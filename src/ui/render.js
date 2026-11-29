// Render isometrico Canvas 2D, estilo low-poly pastel de sombreado plano (GDD 2). Solo lee el estado de la sim.
import { bomboCenter, arcTiles } from '../sim/levelLogic.js';
import { GRID_W, GRID_H } from '../sim/config.js';
import { CHARACTERS } from '../data/characters.js';

const cam = { TW: 54, TH: 27, OX: 0, OY: 0, Z: 1 };
const P = (x, y, z = 0) => ({ x: ((x - y) * cam.TW) / 2 + cam.OX, y: ((x + y) * cam.TH) / 2 + cam.OY - z * cam.Z });

const COL = {
  grassA: '#8BD448',
  grassB: '#82CC40',
  lip: '#5E9E2F',
  earthL: '#8A5A34',
  earthR: '#6B4426',
  mud: '#8A5A34',
  mudDark: '#6F4527',
  dig: '#C9DF7C',
  digLine: '#E8C65A',
  road: '#D9CCAA',
  roadEdge: '#C2B48F',
  water: '#5BB8E8',
  sand: '#E8D9A0',
  gold: '#E8C65A',
  ink: '#1B1B22',
  red: '#E53935',
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (f < 0) {
    r *= 1 + f;
    g *= 1 + f;
    b *= 1 + f;
  } else {
    r += (255 - r) * f;
    g += (255 - g) * f;
    b += (255 - b) * f;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function poly(ctx, pts, fill, stroke, lw = 1) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

const diamond = (ctx, x, y, w, d, z, fill, stroke, lw) => poly(ctx, [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], fill, stroke, lw);

/** Prisma de 3 caras planas (2-3 tonos). base = color de la cara superior. */
function prism(ctx, x, y, w, d, h, base, outline = 'rgba(0,0,0,0.28)') {
  const left = shade(base, -0.16);
  const right = shade(base, -0.3);
  const Db = P(x, y + d, 0);
  const Cb = P(x + w, y + d, 0);
  const Bb = P(x + w, y, 0);
  poly(ctx, [P(x, y + d, h), P(x + w, y + d, h), Cb, Db], left, outline);
  poly(ctx, [P(x + w, y + d, h), P(x + w, y, h), Bb, Cb], right, outline);
  poly(ctx, [P(x, y, h), P(x + w, y, h), P(x + w, y + d, h), P(x, y + d, h)], base, outline);
}

/** Circulo sobre el suelo (en casillas) => elipse isometrica. */
function groundCircle(ctx, cx, cy, r, z, fill, stroke, lw = 1) {
  const c = P(cx, cy, z);
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r * cam.TW * 0.7071, r * cam.TH * 0.7071, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

function line(ctx, a, b, color, lw = 1) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function label(ctx, text, x, y, color = 'rgba(255,255,255,0.85)', size = 10) {
  ctx.font = `700 ${size}px ui-monospace, Consolas, "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/* ------------------------------------------------------------------ terreno */
function drawBackground(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.32);
  g.addColorStop(0, '#B6DEF3');
  g.addColorStop(1, '#DCEFF8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // campos en parches en el horizonte
  const y0 = H * 0.3;
  const bands = [
    ['#E8C65A', 0.0, 0.018],
    ['#B7C85A', 0.018, 0.04],
    ['#E0A55A', 0.04, 0.062],
    ['#9FCB4A', 0.062, 0.085],
  ];
  for (const [c, a, b] of bands) {
    ctx.fillStyle = c;
    ctx.fillRect(0, y0 + H * a, W, H * (b - a) + 1);
  }
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#C9D95C' : '#7FBF3E';
    ctx.fillRect(((i * 73) % W) - 20, y0 + H * 0.02 + (i % 3) * H * 0.02, 60, H * 0.018);
  }
  ctx.fillStyle = '#8BD448';
  ctx.fillRect(0, y0 + H * 0.085, W, H);
}

function drawSlabEdges(ctx) {
  const TD = 9;
  const a = P(0, GRID_H, 0);
  const b = P(GRID_W, GRID_H, 0);
  const c = P(GRID_W, 0, 0);
  const lift = (p, z) => ({ x: p.x, y: p.y - z * cam.Z });
  poly(ctx, [a, b, lift(b, -TD), lift(a, -TD)], COL.earthL, 'rgba(0,0,0,0.3)');
  poly(ctx, [b, c, lift(c, -TD), lift(b, -TD)], COL.earthR, 'rgba(0,0,0,0.3)');
  poly(ctx, [a, b, lift(b, -3), lift(a, -3)], COL.lip);
  poly(ctx, [b, c, lift(c, -3), lift(b, -3)], shade(COL.lip, -0.18));
}

function drawTerrain(ctx, st) {
  drawSlabEdges(ctx);
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const ch = st.terrain[y * GRID_W + x];
      const checker = (x + y) % 2 === 0;
      switch (ch) {
        case 'm': {
          diamond(ctx, x, y, 1, 1, 0, COL.mud, 'rgba(0,0,0,0.18)');
          groundCircle(ctx, x + 0.3, y + 0.35, 0.16, 0, COL.mudDark);
          groundCircle(ctx, x + 0.7, y + 0.62, 0.12, 0, COL.mudDark);
          groundCircle(ctx, x + 0.55, y + 0.2, 0.07, 0, '#A87648');
          break;
        }
        case 'd': {
          diamond(ctx, x, y, 1, 1, 0, checker ? COL.dig : shade(COL.dig, -0.05), 'rgba(0,0,0,0.12)');
          // trama diagonal: zona excavable
          ctx.save();
          ctx.beginPath();
          const pts = [P(x, y), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1)];
          pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.closePath();
          ctx.clip();
          for (let k = 0.2; k < 1; k += 0.3) line(ctx, P(x + k, y), P(x, y + k), 'rgba(176,138,48,0.45)', 1);
          ctx.restore();
          break;
        }
        case 'H': {
          diamond(ctx, x, y, 1, 1, 0, '#A06B3C', 'rgba(0,0,0,0.2)');
          for (let k = 0.25; k < 1; k += 0.25) line(ctx, P(x + k, y + 0.06), P(x + k, y + 0.94), 'rgba(80,48,24,0.55)', 1.5);
          const hit = st.levelId === 1 && st.lv && st.lv.huertoHit;
          const cols = hit ? ['#7A6A4A', '#6E5A3E', '#85704C'] : ['#6BBF3A', '#E8913A', '#E5493A'];
          for (let k = 0; k < 6; k++) {
            const px = x + 0.18 + ((k * 0.37) % 0.66);
            const py = y + 0.15 + ((k * 0.23 + 0.1 * (k % 3)) % 0.7);
            groundCircle(ctx, px, py, hit ? 0.05 : 0.065, 0, cols[k % 3]);
          }
          break;
        }
        case 'R':
        case 'r': {
          diamond(ctx, x, y, 1, 1, 0, COL.road, 'rgba(0,0,0,0.16)');
          line(ctx, P(x + 0.15, y + 0.5), P(x + 0.4, y + 0.5), '#FFFFFF', 2);
          line(ctx, P(x + 0.6, y + 0.5), P(x + 0.85, y + 0.5), '#FFFFFF', 2);
          break;
        }
        default:
          diamond(ctx, x, y, 1, 1, 0, checker ? COL.grassA : COL.grassB, 'rgba(0,0,0,0.07)');
      }
    }
  }
  // zonas rotuladas
  const rect = (ch) => {
    let x0 = 99;
    let x1 = -1;
    let y0 = 99;
    let y1 = -1;
    for (let y = 0; y < GRID_H; y++)
      for (let x = 0; x < GRID_W; x++)
        if (st.terrain[y * GRID_W + x] === ch) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    return x1 < 0 ? null : { x0, x1: x1 + 1, y0, y1: y1 + 1 };
  };
  const dig = rect('d');
  if (dig) {
    poly(ctx, [P(dig.x0, dig.y0), P(dig.x1, dig.y0), P(dig.x1, dig.y1), P(dig.x0, dig.y1)], null, COL.digLine, 2);
    const c = P((dig.x0 + dig.x1) / 2, dig.y0 + 0.5);
    label(ctx, 'ZONA EXCAVABLE', c.x, c.y - 4, 'rgba(120,88,20,0.85)', 10);
  }
  const mud = rect('m');
  if (mud) {
    const c = P((mud.x0 + mud.x1) / 2, (mud.y0 + mud.y1) / 2);
    label(ctx, 'BARRO', c.x, c.y, 'rgba(255,235,200,0.85)', 11);
  }
  const road = rect('R');
  if (road) {
    const c = P((road.x0 + road.x1) / 2, road.y0 + 0.5);
    label(ctx, 'CAMINO EXTERIOR', c.x, c.y, 'rgba(110,92,60,0.9)', 9);
  }
  const ent = rect('r');
  if (ent) {
    const c = P(ent.x0 + 0.5, ent.y0 + 0.5);
    label(ctx, 'ENTRADA', c.x - 16, c.y - 12, 'rgba(110,92,60,0.95)', 8);
  }
}

/* ------------------------------------------------------------------ piezas de suelo */
function drawGround(ctx, st, ui, t) {
  const L = st.lv;
  // piezas construidas sobre el suelo
  for (const p of st.pieces) {
    if (p.type === 'corral') {
      diamond(ctx, p.x, p.y, p.w, p.h, 0, '#A8E366', 'rgba(60,110,20,0.35)', 1.5);
    } else if (p.type === 'camino') {
      diamond(ctx, p.x, p.y, 1, 1, 0, COL.road, COL.roadEdge, 1.5);
      line(ctx, P(p.x + 0.2, p.y + 0.5), P(p.x + 0.8, p.y + 0.5), '#fff', 2);
    } else if (p.type === 'piso') {
      prism(ctx, p.x + 0.04, p.y + 0.04, 0.92, 0.92, 3, '#C9CDD3');
      line(ctx, P(p.x + 0.3, p.y + 0.3, 3), P(p.x + 0.55, p.y + 0.62, 3), 'rgba(90,96,108,0.7)', 1);
      line(ctx, P(p.x + 0.55, p.y + 0.62, 3), P(p.x + 0.7, p.y + 0.55, 3), 'rgba(90,96,108,0.7)', 1);
    } else if (p.type === 'lago') {
      diamond(ctx, p.x, p.y, p.w, p.h, 0, COL.grassA, null);
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      groundCircle(ctx, cx, cy, 0.98, 0, COL.sand, 'rgba(0,0,0,0.18)');
      groundCircle(ctx, cx, cy, 0.8, 0, COL.water, 'rgba(255,255,255,0.35)');
      groundCircle(ctx, cx - 0.12, cy - 0.1, 0.5, 0, 'rgba(255,255,255,0.12)');
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 4; i++) {
        const c = P(cx - 0.5 + i * 0.35, cy - 0.3 + ((i * 0.37) % 0.6), 0);
        const dx = Math.sin(t * 1.5 + i) * 1.5;
        ctx.beginPath();
        ctx.moveTo(c.x - 6 + dx, c.y);
        ctx.quadraticCurveTo(c.x - 3 + dx, c.y - 3, c.x + dx, c.y);
        ctx.quadraticCurveTo(c.x + 3 + dx, c.y + 3, c.x + 6 + dx, c.y);
        ctx.stroke();
      }
    } else if (p.type === 'duchita') {
      const zone = [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (const [dx, dy] of zone) {
        const zx = p.x + dx;
        const zy = p.y + dy;
        if (zx >= 0 && zy >= 0 && zx < GRID_W && zy < GRID_H) diamond(ctx, zx, zy, 1, 1, 0, 'rgba(120,200,255,0.28)', 'rgba(60,150,220,0.55)', 1);
      }
      groundCircle(ctx, p.x + 0.5, p.y + 0.5, 0.42, 0, COL.mud, COL.mudDark);
      groundCircle(ctx, p.x + 0.45, p.y + 0.55, 0.2, 0, COL.mudDark);
    }
  }
  // casillas hundidas
  for (let i = 0; i < st.sunk.length; i++) {
    if (!st.sunk[i]) continue;
    const x = i % GRID_W;
    const y = Math.floor(i / GRID_W);
    groundCircle(ctx, x + 0.5, y + 0.5, 0.46, 0, '#4B2F19', '#2E1B0E', 1.5);
    const c = P(x + 0.5, y + 0.5);
    line(ctx, { x: c.x - 7, y: c.y - 3 }, { x: c.x + 7, y: c.y + 3 }, '#F4D35E', 2);
    line(ctx, { x: c.x - 7, y: c.y + 3 }, { x: c.x + 7, y: c.y - 3 }, '#F4D35E', 2);
  }
  // arco de la cola (nivel 4): pronostico
  if (st.levelId === 4 && L) {
    const tiles = L.done ? L.arc : arcTiles(st);
    const pulse = 0.5 + 0.1 * Math.sin(t * 5);
    for (const a of tiles) {
      diamond(ctx, a.x, a.y, 1, 1, 0, `rgba(255,64,44,${pulse})`, 'rgba(255,255,255,0.9)', 1.5);
      for (const k of [0.33, 0.66]) line(ctx, P(a.x + k, a.y), P(a.x, a.y + k), 'rgba(255,255,255,0.5)', 1);
    }
  }
  // ruta prevista
  if (ui.path && ui.path.length > 1) {
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2.5;
    for (let i = 1; i < ui.path.length; i++) {
      const a = ui.path[i - 1];
      const b = ui.path[i];
      const bad = st.terrain[b.y * GRID_W + b.x] === 'H';
      ctx.strokeStyle = bad ? '#E53935' : '#FFFFFF';
      const pa = P(a.x + 0.5, a.y + 0.5, 1);
      const pb = P(b.x + 0.5, b.y + 0.5, 1);
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    ctx.restore();
    const e = ui.path[ui.path.length - 1];
    const pe = P(e.x + 0.5, e.y + 0.5, 1);
    ctx.beginPath();
    ctx.arc(pe.x, pe.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ objetos */
function drawCasa(ctx, p) {
  const h = 20;
  prism(ctx, p.x, p.y, p.w, p.h, h, '#F2E3C6');
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const apex = P(cx, cy, h + 14);
  const A = P(p.x - 0.12, p.y - 0.12, h);
  const B = P(p.x + p.w + 0.12, p.y - 0.12, h);
  const C = P(p.x + p.w + 0.12, p.y + p.h + 0.12, h);
  const D = P(p.x - 0.12, p.y + p.h + 0.12, h);
  poly(ctx, [A, B, apex], '#D8694B', 'rgba(0,0,0,0.25)');
  poly(ctx, [A, D, apex], '#CC5E42', 'rgba(0,0,0,0.25)');
  poly(ctx, [D, C, apex], '#B04A33', 'rgba(0,0,0,0.25)');
  poly(ctx, [C, B, apex], '#963F2B', 'rgba(0,0,0,0.25)');
  // puerta y ventana
  poly(ctx, [P(p.x + 0.7, p.y + p.h, 0), P(p.x + 1.2, p.y + p.h, 0), P(p.x + 1.2, p.y + p.h, 15), P(p.x + 0.7, p.y + p.h, 15)], '#B9825A', 'rgba(0,0,0,0.3)');
  poly(ctx, [P(p.x + p.w, p.y + 0.6, 9), P(p.x + p.w, p.y + 1.1, 9), P(p.x + p.w, p.y + 1.1, 19), P(p.x + p.w, p.y + 0.6, 19)], '#BFE8C9', 'rgba(255,255,255,0.8)');
  if (p.lost) crossOut(ctx, P(cx, cy, h + 8));
}

function drawGranero(ctx, p) {
  const h = 22;
  prism(ctx, p.x, p.y, p.w, p.h, h, '#D4654F');
  const R0 = P(p.x - 0.05, p.y + p.h / 2, h + 14);
  const R1 = P(p.x + p.w + 0.05, p.y + p.h / 2, h + 14);
  const D = P(p.x - 0.05, p.y + p.h + 0.05, h);
  const C = P(p.x + p.w + 0.05, p.y + p.h + 0.05, h);
  const B = P(p.x + p.w + 0.05, p.y - 0.05, h);
  poly(ctx, [D, C, R1, R0], '#7E3328', 'rgba(0,0,0,0.3)');
  poly(ctx, [C, B, R1], '#B04A38', 'rgba(0,0,0,0.3)');
  // puerta con X
  const d0 = P(p.x + 0.55, p.y + p.h, 0);
  const d1 = P(p.x + 1.45, p.y + p.h, 0);
  const d2 = P(p.x + 1.45, p.y + p.h, 14);
  const d3 = P(p.x + 0.55, p.y + p.h, 14);
  poly(ctx, [d0, d1, d2, d3], '#F4EFE6', 'rgba(0,0,0,0.3)');
  line(ctx, d0, d2, '#B04A38', 1.5);
  line(ctx, d1, d3, '#B04A38', 1.5);
  if (p.lost) crossOut(ctx, P(p.x + p.w / 2, p.y + p.h / 2, h + 6));
}

function drawCerca(ctx, p) {
  const yy = p.y + 0.5;
  for (const z of [4, 8.5]) line(ctx, P(p.x, yy, z), P(p.x + p.w, yy, z), '#8A5A34', 2.2);
  for (let i = 0; i <= p.w; i++) line(ctx, P(p.x + i, yy, 0), P(p.x + i, yy, 12), '#6B4426', 3.2);
  if (p.lost) crossOut(ctx, P(p.x + p.w / 2, yy, 14));
}

function crossOut(ctx, c) {
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#E53935';
  ctx.beginPath();
  ctx.moveTo(c.x - 11, c.y - 11);
  ctx.lineTo(c.x + 11, c.y + 11);
  ctx.moveTo(c.x + 11, c.y - 11);
  ctx.lineTo(c.x - 11, c.y + 11);
  ctx.stroke();
  ctx.restore();
}

function drawBebedero(ctx, p) {
  prism(ctx, p.x + 0.15, p.y + 0.28, 0.7, 0.44, 5, '#9A6A3E');
  diamond(ctx, p.x + 0.2, p.y + 0.33, 0.6, 0.34, 5, COL.water, null);
}

function drawCorralFence(ctx, p, front) {
  const posts = (pts, z) => pts.forEach((a) => line(ctx, P(a[0], a[1], 0), P(a[0], a[1], z), '#6B4426', 3.2));
  const rails = (a, b) => {
    for (const z of [4, 9]) line(ctx, P(a[0], a[1], z), P(b[0], b[1], z), '#8A5A34', 2);
  };
  const x0 = p.x;
  const y0 = p.y;
  const x1 = p.x + p.w;
  const y1 = p.y + p.h;
  if (!front) {
    rails([x0, y0], [x1, y0]);
    rails([x0, y0], [x0, y1]);
    const pts = [];
    for (let i = 0; i <= p.w; i++) pts.push([x0 + i, y0]);
    for (let j = 1; j <= p.h; j++) pts.push([x0, y0 + j]);
    posts(pts, 12);
  } else {
    rails([x0, y1], [x1, y1]);
    rails([x1, y0], [x1, y1]);
    const pts = [];
    for (let i = 1; i <= p.w; i++) pts.push([x0 + i, y1]);
    for (let j = 0; j < p.h; j++) pts.push([x1, y0 + j]);
    posts(pts, 12);
  }
}

function drawDuchitaPole(ctx, p, t) {
  const b = P(p.x + 0.5, p.y + 0.5, 0);
  const top = P(p.x + 0.5, p.y + 0.5, 30);
  line(ctx, b, top, '#7A818C', 3);
  prism(ctx, p.x + 0.4, p.y + 0.4, 0.2, 0.2, 34, '#9AA3AE');
  ctx.strokeStyle = 'rgba(90,180,240,0.9)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 7; i++) {
    const a = ((i + (t * 4) % 1) / 7) * Math.PI * 2;
    const dx = Math.cos(a) * 14;
    const dy = Math.sin(a) * 5;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 2);
    ctx.lineTo(top.x + dx * 0.6, top.y + 8 + dy * 0.4 + ((t * 30 + i * 7) % 12));
    ctx.stroke();
  }
}

function drawComedero(ctx, p, st) {
  // comedero (batea) al frente y tolva con patas atras
  prism(ctx, p.x + 0.15, p.y + 1.2, 1.55, 0.6, 7, '#8A5A34');
  diamond(ctx, p.x + 0.22, p.y + 1.27, 1.4, 0.46, 7, '#B07A47', null);
  const cols = ['#6BBF3A', '#E8913A', '#E5493A', '#F4D35E'];
  for (let i = 0; i < 7; i++) {
    const c = P(p.x + 0.35 + i * 0.2, p.y + 1.5 + (i % 2) * 0.08, 7);
    ctx.fillStyle = cols[i % 4];
    ctx.beginPath();
    ctx.arc(c.x, c.y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // patas
  for (const [dx, dy] of [
    [0.35, 0.35],
    [1.05, 0.35],
    [0.35, 0.85],
    [1.05, 0.85],
  ])
    line(ctx, P(p.x + dx, p.y + dy, 0), P(p.x + dx, p.y + dy, 26), '#6C7480', 2.2);
  // tolva invertida
  const top = [P(p.x + 0.2, p.y + 0.2, 46), P(p.x + 1.2, p.y + 0.2, 46), P(p.x + 1.2, p.y + 1.0, 46), P(p.x + 0.2, p.y + 1.0, 46)];
  const bot = [P(p.x + 0.55, p.y + 0.5, 27), P(p.x + 0.85, p.y + 0.5, 27), P(p.x + 0.85, p.y + 0.75, 27), P(p.x + 0.55, p.y + 0.75, 27)];
  poly(ctx, [top[3], top[2], bot[2], bot[3]], '#8E97A4', 'rgba(0,0,0,0.3)');
  poly(ctx, [top[2], top[1], bot[1], bot[2]], '#6F7885', 'rgba(0,0,0,0.3)');
  poly(ctx, top, COL.gold, 'rgba(0,0,0,0.3)');
  // armario y silo (nivel de llenado)
  prism(ctx, p.x + 1.3, p.y + 0.3, 0.4, 0.4, 14, '#9AA3AE');
  const f = st.lv && st.lv.silo !== undefined ? Math.min(1, st.lv.silo / st.level.params.siloCap) : 0;
  const a = P(p.x + 0.4, p.y + 0.4, 47);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(a.x - 16, a.y - 14, 32, 5);
  ctx.fillStyle = f < 0.15 ? '#E53935' : '#6CC24A';
  ctx.fillRect(a.x - 16, a.y - 14, 32 * f, 5);
}

function drawBunker(ctx, p, st) {
  const h = 22;
  prism(ctx, p.x, p.y, p.w, p.h, h, '#9AA0A8');
  // puerta de acero en la cara izquierda
  const d0 = P(p.x + 0.5, p.y + p.h, 0);
  const d1 = P(p.x + 1.5, p.y + p.h, 0);
  const d2 = P(p.x + 1.5, p.y + p.h, 15);
  const d3 = P(p.x + 0.5, p.y + p.h, 15);
  poly(ctx, [d0, d1, d2, d3], '#5F6670', 'rgba(0,0,0,0.4)');
  const dc = P(p.x + 1, p.y + p.h, 7.5);
  ctx.beginPath();
  ctx.ellipse(dc.x, dc.y, 4, 5, 0, 0, Math.PI * 2);
  ctx.strokeStyle = '#C9D0D8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // ventilacion
  const v = P(p.x + 0.6, p.y + 0.6, h);
  ctx.beginPath();
  ctx.ellipse(v.x, v.y, 8, 4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6F757E';
  ctx.fill();
  prism(ctx, p.x + 1.3, p.y + 0.4, 0.2, 0.2, h + 8, '#7C838D');
  if (st.levelId === 4 && st.lv) {
    const inside = st.lv.people.filter((m) => m.mode === 'in').length;
    const c = P(p.x + 1, p.y + 1, h + 18);
    label(ctx, `${inside}/${st.lv.people.length}`, c.x, c.y, '#fff', 11);
  }
}

/* ------------------------------------------------------------------ personas */
function drawPerson(ctx, c, h, shirt, accent, kind, face = 1) {
  const u = h / 24;
  const X = (x) => c.x + x * u * face;
  const Y = (y) => c.y - y * u;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 6 * u, 2.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // piernas
  ctx.fillStyle = '#5B4A3A';
  ctx.fillRect(X(-3) - (face < 0 ? 2.4 * u : 0), Y(9), 2.4 * u, 9 * u);
  ctx.fillRect(X(0.6) - (face < 0 ? 2.4 * u : 0), Y(9), 2.4 * u, 9 * u);
  // botas
  ctx.fillStyle = '#3E2C20';
  ctx.fillRect(X(-3.4) - (face < 0 ? 3.2 * u : 0), Y(2), 3.2 * u, 2 * u);
  ctx.fillRect(X(0.4) - (face < 0 ? 3.2 * u : 0), Y(2), 3.2 * u, 2 * u);
  // torso
  poly(ctx, [{ x: X(-4), y: Y(9) }, { x: X(4), y: Y(9) }, { x: X(3.4), y: Y(18) }, { x: X(-3.4), y: Y(18) }], shirt, 'rgba(0,0,0,0.3)');
  poly(ctx, [{ x: X(0.5), y: Y(9) }, { x: X(4), y: Y(9) }, { x: X(3.4), y: Y(18) }, { x: X(0.5), y: Y(18) }], shade(shirt.startsWith('#') ? shirt : '#888888', -0.18));
  if (accent) {
    ctx.fillStyle = accent;
    ctx.fillRect(X(-3.4) - (face < 0 ? 6.8 * u : 0), Y(12.5), 6.8 * u, 1.6 * u);
  }
  // cabeza
  ctx.beginPath();
  ctx.arc(X(0), Y(21), 3.7 * u, 0, Math.PI * 2);
  ctx.fillStyle = '#EBB98C';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  // pelo / accesorio
  ctx.fillStyle = '#4A2E1F';
  if (kind === 'axel') {
    ctx.beginPath();
    ctx.arc(X(0), Y(22.2), 3.8 * u, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accent || '#E0A62C';
    ctx.beginPath();
    ctx.ellipse(X(-4.6), Y(11), 2.4 * u, 1.6 * u, 0, 0, Math.PI * 2); // casco colgado del cinturon
    ctx.fill();
  } else if (kind === 'sofia') {
    ctx.beginPath();
    ctx.arc(X(0), Y(22.2), 3.8 * u, Math.PI, Math.PI * 2);
    ctx.fill();
    poly(ctx, [{ x: X(-3), y: Y(24) }, { x: X(-6.5), y: Y(25) }, { x: X(-5.5), y: Y(19) }], '#4A2E1F'); // coleta
    ctx.fillStyle = '#9AD6EE';
    ctx.fillRect(X(-2.6) - (face < 0 ? 5.2 * u : 0), Y(23.3), 5.2 * u, 1.4 * u); // gafas en la frente
  } else if (kind === 'gabrielle') {
    ctx.fillStyle = accent || '#3FC1AE';
    ctx.beginPath();
    ctx.arc(X(0), Y(22.4), 4 * u, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F4F1EA';
    ctx.fillRect(X(-5.8) - (face < 0 ? 3 * u : 0), Y(17), 3 * u, 5 * u); // portapapeles
  } else {
    ctx.beginPath();
    ctx.arc(X(0), Y(22.2), 3.8 * u, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  // ojo
  ctx.fillStyle = '#222';
  ctx.fillRect(X(1.3), Y(21.4), 0.9 * u, 1.2 * u);
}

/* ------------------------------------------------------------------ camion */
function drawTruck(ctx, tr) {
  const x = tr.x;
  const y = tr.y;
  let along = 'y';
  const nxt = tr.path && tr.path[tr.pi];
  if (nxt) {
    const dx = Math.abs(nxt.x + 0.5 - tr.x);
    const dy = Math.abs(nxt.y + 0.5 - tr.y);
    along = dx > dy ? 'x' : 'y';
  }
  const L = 0.5;
  const Wd = 0.3;
  const w = along === 'x' ? L : Wd;
  const d = along === 'x' ? Wd : L;
  prism(ctx, x - w / 2, y - d / 2, w, d, 8, '#F2A93B');
  // cabina
  if (along === 'x') prism(ctx, x + w / 2 - 0.16, y - d / 2, 0.16, d, 11, '#E8803B');
  else prism(ctx, x - w / 2, y + d / 2 - 0.16, w, 0.16, 11, '#E8803B');
}

/* ------------------------------------------------------------------ Bombo */
const BOMBO_BODY = {
  upper: [[-0.72, 0.4], [-0.66, 0.62], [-0.35, 0.8], [0.1, 0.86], [0.5, 0.8], [0.72, 0.62], [0.74, 0.4]],
  lower: [[-0.72, 0.4], [0.74, 0.4], [0.66, 0.22], [0.1, 0.16], [-0.5, 0.2]],
  shadow: [[0.0, 0.86], [0.5, 0.8], [0.74, 0.62], [0.74, 0.4], [0.2, 0.4]],
  belly: [[-0.4, 0.27], [0.5, 0.27], [0.44, 0.17], [-0.3, 0.17]],
  tail: [[-0.62, 0.52], [-1.05, 0.38], [-1.3, 0.2], [-1.14, 0.12], [-0.8, 0.18], [-0.5, 0.24]],
  tailTip: [[-1.3, 0.2], [-1.44, 0.31], [-1.52, 0.18], [-1.4, 0.08], [-1.2, 0.12]],
  head: [[0.62, 0.62], [0.72, 0.88], [0.95, 0.97], [1.12, 0.89], [1.16, 0.7], [1.1, 0.52], [0.8, 0.48]],
  snout: [[1.0, 0.78], [1.36, 0.76], [1.42, 0.6], [1.34, 0.46], [1.0, 0.46]],
};

function drawBombo(ctx, c, u, face, phase, moving, s, squash = 0) {
  const X = (x) => c.x + x * u * face;
  const Y = (y) => c.y - y * u;
  const pt = (a) => ({ x: X(a[0]), y: Y(a[1]) });
  const fill = (arr, col, stroke = 'rgba(55,78,45,0.75)') => poly(ctx, arr.map(pt), col, stroke, Math.max(0.8, u * 0.025));
  ctx.save();
  if (squash) {
    ctx.translate(c.x, c.y);
    ctx.scale(1 + squash, 1 - squash);
    ctx.translate(-c.x, -c.y);
  }
  // sombra
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 1, 1.2 * u, 0.3 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = moving ? Math.sin(phase * 2) * 0.025 : 0;
  const lift = (k) => (moving ? Math.max(0, Math.sin(phase + k)) * 0.07 : 0);
  const leg = (x, k, col, dark) => {
    const l = lift(k);
    fill([[x, 0.34 + bob], [x + 0.17, 0.34 + bob], [x + 0.17, l], [x, l]], col);
    fill([[x + 0.08, 0.34 + bob], [x + 0.17, 0.34 + bob], [x + 0.17, l], [x + 0.08, l]], dark, null);
    ctx.fillStyle = '#E6E6C8';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(X(x + 0.03 + i * 0.055), Y(l + 0.02), Math.max(0.8, u * 0.025), 0, Math.PI * 2);
      ctx.fill();
    }
  };
  // patas lejanas
  leg(-0.26, 0, '#7F9873', '#6F8A63');
  leg(0.52, Math.PI, '#7F9873', '#6F8A63');
  // cola
  fill(BOMBO_BODY.tail, '#98AF8A');
  fill(BOMBO_BODY.tailTip, '#52C9C4');
  poly(ctx, [pt([-1.3, 0.2]), pt([-1.4, 0.09]), pt([-1.2, 0.12])], '#2AA3A3');
  // cuerpo (3 tonos)
  ctx.save();
  ctx.translate(0, -bob * u);
  fill(BOMBO_BODY.lower, '#8CA57F');
  fill(BOMBO_BODY.upper, '#A9BD9A');
  poly(ctx, BOMBO_BODY.shadow.map(pt), 'rgba(80,110,70,0.35)', null);
  fill(BOMBO_BODY.belly, '#D4DFBD', null);
  // placas de musgo
  const plates = [[-0.44, 0.8, 0.17], [-0.2, 0.86, 0.19], [0.04, 0.89, 0.2], [0.3, 0.85, 0.16]];
  plates.forEach(([px, py, r], i) => {
    const hex = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      hex.push([px + Math.cos(a) * r, py + Math.sin(a) * r * 0.78]);
    }
    fill(hex, i % 2 ? '#7FA05C' : '#8DB06A', 'rgba(50,80,35,0.8)');
    poly(ctx, [pt(hex[0]), pt(hex[1]), pt(hex[2]), pt([px, py])], '#5F8A3F', null);
  });
  // cabeza (mas grande y tierna cuando es cachorro)
  const hs = 1 + 0.32 * Math.max(0, 1 - s / 2);
  const hp = (a) => [0.7 + (a[0] - 0.7) * hs, 0.5 + (a[1] - 0.5) * hs];
  fill(BOMBO_BODY.head.map(hp), '#A9BD9A');
  fill(BOMBO_BODY.snout.map(hp), '#9DB490');
  const m0 = hp([1.04, 0.55]);
  const m1 = hp([1.4, 0.62]);
  ctx.beginPath();
  ctx.moveTo(X(m0[0]), Y(m0[1]));
  ctx.lineTo(X(m1[0]), Y(m1[1]));
  ctx.strokeStyle = '#223';
  ctx.lineWidth = Math.max(1, u * 0.04);
  ctx.stroke();
  ctx.fillStyle = '#2B3a2b';
  for (const nx of [1.28, 1.38]) {
    const n = hp([nx, 0.7]);
    ctx.beginPath();
    ctx.arc(X(n[0]), Y(n[1]), Math.max(0.8, u * 0.025), 0, Math.PI * 2);
    ctx.fill();
  }
  const e = hp([0.96, 0.84]);
  ctx.beginPath();
  ctx.arc(X(e[0]), Y(e[1]), u * 0.085 * hs, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = '#223';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(X(e[0] + 0.015), Y(e[1] - 0.005), u * 0.045 * hs, 0, Math.PI * 2);
  ctx.fillStyle = '#111';
  ctx.fill();
  // orejita aleta y cristales turquesa
  const ear = [hp([0.78, 0.92]), hp([0.68, 1.04]), hp([0.9, 1.0])];
  fill(ear, '#8FD6D6', 'rgba(30,110,110,0.7)');
  for (const [cx, cy, r] of [[0.56, 0.98, 0.09], [0.44, 0.95, 0.07], [0.66, 1.06, 0.07]]) {
    fill([[cx, cy + r * 1.6], [cx + r, cy], [cx, cy - r * 1.3], [cx - r, cy]], '#6FD0CE', 'rgba(30,110,110,0.7)');
  }
  ctx.restore();
  // patas cercanas
  leg(-0.5, Math.PI, '#A3B994', '#8CA57F');
  leg(0.3, 0, '#A3B994', '#8CA57F');
  ctx.restore();
}

/* ------------------------------------------------------------------ bandera de saludo */
function drawFlag(ctx, c) {
  line(ctx, c, { x: c.x, y: c.y - 30 }, '#4A4F5A', 2.4);
  poly(ctx, [{ x: c.x, y: c.y - 30 }, { x: c.x + 17, y: c.y - 25 }, { x: c.x, y: c.y - 19 }], '#FFD84D', '#1B1B22', 1.2);
  label(ctx, 'SALUDO', c.x, c.y - 36, '#1B1B22', 9);
}

/* ------------------------------------------------------------------ vista previa de construccion */
function drawPreview(ctx, st, ui, t) {
  const pv = ui.preview;
  if (!pv) return;
  const tiles = pv.tiles;
  const ok = pv.ok;
  const fill = ok ? 'rgba(80,200,90,0.45)' : 'rgba(229,57,53,0.45)';
  const edge = ok ? '#2E9E3A' : '#B71C1C';
  for (const q of tiles) diamond(ctx, q.x, q.y, 1, 1, 0, fill, edge, 2);
  // silueta translucida de la pieza
  ctx.save();
  ctx.globalAlpha = 0.6;
  const p = { x: pv.x, y: pv.y, w: pv.w, h: pv.h };
  switch (pv.piece) {
    case 'corral':
      drawCorralFence(ctx, p, false);
      drawCorralFence(ctx, p, true);
      break;
    case 'piso':
      prism(ctx, p.x + 0.04, p.y + 0.04, 0.92, 0.92, 3, '#C9CDD3');
      break;
    case 'duchita':
      drawDuchitaPole(ctx, p, t);
      break;
    case 'comedero':
      drawComedero(ctx, p, st);
      break;
    case 'bunker':
      drawBunker(ctx, p, { levelId: 0 });
      break;
    case 'lago': {
      groundCircle(ctx, p.x + 1, p.y + 1, 0.98, 0, COL.sand);
      groundCircle(ctx, p.x + 1, p.y + 1, 0.8, 0, COL.water);
      break;
    }
    case 'camino':
      line(ctx, P(p.x + 0.2, p.y + 0.5, 1), P(p.x + 0.8, p.y + 0.5, 1), '#fff', 3);
      break;
    default:
  }
  ctx.restore();
  // etiqueta de coste
  const mid = P(pv.x + pv.w / 2, pv.y + pv.h / 2, 0);
  const text = ok ? `-${pv.cost}` : '✕';
  ctx.font = '800 12px ui-monospace, Consolas, monospace';
  const tw = ctx.measureText(text).width + 12;
  ctx.fillStyle = ok ? '#1B1B22' : '#B71C1C';
  const bx = mid.x - tw / 2;
  const by = mid.y - 38;
  ctx.beginPath();
  ctx.roundRect(bx, by, tw, 18, 6);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, mid.x, by + 9);
}

/* ------------------------------------------------------------------ escena completa */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 360;
  let H = 330;
  let dpr = 1;
  const prevPos = { x: null, y: null, moving: false, phase: 0 };

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2.5, window.devicePixelRatio || 1);
    W = Math.max(200, Math.round(r.width));
    H = Math.max(160, Math.round(r.height));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    layout();
  }

  function layout() {
    const RATIO = 0.6; // camara isometrica suave: casillas un poco mas altas que el 2:1 clasico
    cam.TW = Math.max(30, Math.min((W - 14) / ((GRID_W + GRID_H) / 2), (H - 84) / (((GRID_W + GRID_H) / 2) * RATIO + 0.4)));
    cam.TH = cam.TW * RATIO;
    cam.Z = cam.TW / 54;
    cam.OX = W / 2 + ((GRID_H - GRID_W) / 4) * cam.TW;
    const gh = ((GRID_W + GRID_H) / 2) * cam.TH;
    cam.OY = (H - gh) / 2 + 14;
  }

  function tileAt(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const px = ((clientX - r.left) * W) / r.width;
    const py = ((clientY - r.top) * H) / r.height;
    const u = (px - cam.OX) / (cam.TW / 2);
    const v = (py - cam.OY) / (cam.TH / 2);
    const x = Math.floor((u + v) / 2);
    const y = Math.floor((v - u) / 2);
    if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
    return { x, y };
  }

  function render(st, ui, now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground(ctx, W, H);
    ctx.save();
    if (ui.shake > 0) ctx.translate(Math.sin(now * 70) * 2.2 * ui.shake, Math.cos(now * 63) * 1.6 * ui.shake);

    drawTerrain(ctx, st);
    drawGround(ctx, st, ui, now);

    // objetos ordenados por profundidad
    const items = [];
    const add = (d, f) => items.push({ d, f });
    for (const p of st.pieces) {
      const dc = p.x + p.w / 2 + (p.y + p.h / 2);
      switch (p.type) {
        case 'casa':
          add(dc, () => drawCasa(ctx, p));
          break;
        case 'granero':
          add(dc, () => drawGranero(ctx, p));
          break;
        case 'cerca':
          add(dc, () => drawCerca(ctx, p));
          break;
        case 'bebedero':
          add(dc, () => drawBebedero(ctx, p));
          break;
        case 'corral':
          add(p.x + p.y - 0.4, () => drawCorralFence(ctx, p, false));
          add(p.x + p.w + p.y + p.h + 0.4, () => drawCorralFence(ctx, p, true));
          break;
        case 'duchita':
          add(dc, () => drawDuchitaPole(ctx, p, now));
          break;
        case 'comedero':
          add(dc, () => drawComedero(ctx, p, st));
          break;
        case 'bunker':
          add(dc, () => drawBunker(ctx, p, st));
          break;
        default:
      }
    }
    // trucks
    if (st.levelId === 3 && st.lv) for (const tr of st.lv.trucks) if (tr.phase !== 'trip') add(tr.x + tr.y, () => drawTruck(ctx, tr));
    // personas
    if (st.levelId === 4 && st.lv) {
      const cols = ['#7E8FD6', '#D66FA8', '#6DBB6D'];
      const exposed = !st.lv.done ? arcFlags(st) : new Set(st.lv.exposed);
      for (const m of st.lv.people) {
        if (m.mode === 'in') continue;
        add(m.x + m.y, () => {
          const c = P(m.x, m.y, 0);
          drawPerson(ctx, c, 15 * cam.Z * 1.25, cols[(m.id - 1) % 3], null, 'x', m.face || 1);
          if (exposed.has(m.id)) {
            ctx.fillStyle = '#E53935';
            ctx.beginPath();
            ctx.moveTo(c.x, c.y - 29);
            ctx.lineTo(c.x + 7, c.y - 17);
            ctx.lineTo(c.x - 7, c.y - 17);
            ctx.closePath();
            ctx.fill();
            label(ctx, '!', c.x, c.y - 21, '#fff', 10);
          }
        });
      }
      const S = st.lv.saludo;
      add(S.x + S.y + 1, () => drawFlag(ctx, P(S.x + 0.5, S.y + 0.5, 0)));
    }
    // humano de referencia (el personaje elegido)
    const hum = st.level.human;
    if (hum) {
      const ch = CHARACTERS[ui.character] || CHARACTERS.sofia;
      add(hum.x + hum.y + 1, () => {
        const c = P(hum.x + 0.5, hum.y + 0.5, 0);
        drawPerson(ctx, c, 24 * cam.Z * 1.25, '#4F7CAC', ch.color, ch.id, -1);
        label(ctx, 'TÚ', c.x, c.y - 36 * cam.Z, 'rgba(27,27,34,0.85)', 9);
      });
    }
    // Bombo
    const k = st.kaiju;
    if (k && st.levelId !== 4) {
      const moved = prevPos.x === null ? 0 : Math.hypot(k.x - prevPos.x, k.y - prevPos.y);
      prevPos.moving = moved > 0.0004 || (prevPos.moving && moved > 0.00001);
      prevPos.x = k.x;
      prevPos.y = k.y;
      if (prevPos.moving) prevPos.phase += 0.2;
      const len = 0.85 * Math.pow(k.s, 0.45);
      const u = (len * cam.TW * 0.95) / 2.95;
      const pulse = Math.max(0, ui.pulse || 0);
      add(k.x + k.y + 0.3, () => drawBombo(ctx, P(k.x, k.y, 0), u, k.face || 1, prevPos.phase, prevPos.moving, k.s, 0.07 * Math.sin(pulse * Math.PI) * (pulse > 0 ? 1 : 0)));
    } else if (k && st.levelId === 4) {
      const c = bomboCenter();
      const swing = ui.swing || 0;
      add(c.x + c.y + 0.3, () => {
        const len = 0.85 * Math.pow(10, 0.45);
        const u = (len * cam.TW * 0.95) / 2.95;
        drawBombo(ctx, P(c.x, c.y, 0), u, st.lv.swing ? (swing % 0.6 < 0.3 ? 1 : -1) : -1, 0, false, 10, 0);
      });
    }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();

    drawPreview(ctx, st, ui, now);
    ctx.restore();
  }

  const arcFlags = (st) => {
    const set = new Set();
    const fcTiles = arcTiles(st);
    for (const m of st.lv.people) if (m.mode !== 'in' && fcTiles.some((q) => q.x === Math.floor(m.x) && q.y === Math.floor(m.y))) set.add(m.id);
    return set;
  };

  return { resize, render, tileAt, ctx, get size() { return { W, H }; } };
}

/* ------------------------------------------------------------------ iconos (paleta, seleccion de personaje, mapa) */
function iconCanvas(canvas, draw) {
  const dpr = Math.min(2.5, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 64;
  const h = canvas.clientHeight || 56;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const saved = { ...cam };
  draw(ctx, w, h);
  Object.assign(cam, saved);
}

export function paintIcon(canvas, type) {
  iconCanvas(canvas, (ctx, w, h) => {
    cam.TW = Math.min(w / 2.2, 46);
    cam.TH = cam.TW * 0.5;
    cam.Z = cam.TW / 54;
    cam.OX = w / 2;
    cam.OY = h * 0.42;
    const base = (x, y, ww, dd) => {
      diamond(ctx, x, y, ww, dd, 0, COL.grassA, 'rgba(0,0,0,0.2)');
      poly(ctx, [P(x, y + dd, 0), P(x + ww, y + dd, 0), P(x + ww, y + dd, -4), P(x, y + dd, -4)], COL.lip);
      poly(ctx, [P(x + ww, y + dd, 0), P(x + ww, y, 0), P(x + ww, y, -4), P(x + ww, y + dd, -4)], shade(COL.lip, -0.2));
    };
    switch (type) {
      case 'corral': {
        cam.OY = h * 0.34;
        const p = { x: 0, y: 0, w: 1.4, h: 1.4 };
        base(0, 0, 1.4, 1.4);
        diamond(ctx, 0, 0, 1.4, 1.4, 0, '#A8E366', null);
        drawCorralFence(ctx, p, false);
        drawCorralFence(ctx, p, true);
        break;
      }
      case 'piso':
        cam.OY = h * 0.38;
        base(0, 0, 1.4, 1.4);
        for (const [x, y] of [[0.05, 0.05], [0.72, 0.05], [0.05, 0.72], [0.72, 0.72]]) prism(ctx, x, y, 0.62, 0.62, 3, '#C9CDD3');
        break;
      case 'lago':
        cam.OY = h * 0.38;
        base(0, 0, 1.4, 1.4);
        groundCircle(ctx, 0.7, 0.7, 0.62, 0, COL.sand, 'rgba(0,0,0,0.2)');
        groundCircle(ctx, 0.7, 0.7, 0.5, 0, COL.water, 'rgba(255,255,255,0.4)');
        break;
      case 'duchita':
        cam.OY = h * 0.55;
        base(0, 0, 1.4, 1.4);
        groundCircle(ctx, 0.7, 0.7, 0.42, 0, COL.mud, COL.mudDark);
        drawDuchitaPole(ctx, { x: 0.2, y: 0.2 }, 0);
        break;
      case 'comedero':
        cam.OY = h * 0.7;
        cam.TW *= 0.62;
        cam.TH = cam.TW * 0.5;
        cam.Z = cam.TW / 54;
        base(0, 0, 2, 2);
        drawComedero(ctx, { x: 0, y: 0, w: 2, h: 2 }, { lv: null, level: { params: { siloCap: 4 } } });
        break;
      case 'bunker':
        cam.OY = h * 0.5;
        cam.TW *= 0.7;
        cam.TH = cam.TW * 0.5;
        cam.Z = cam.TW / 54;
        base(0, 0, 2, 2);
        drawBunker(ctx, { x: 0, y: 0, w: 2, h: 2 }, { levelId: 0 });
        break;
      case 'camino':
        cam.OY = h * 0.4;
        diamond(ctx, 0, 0, 1.4, 1.4, 0, COL.road, COL.roadEdge, 2);
        line(ctx, P(0.25, 0.7), P(1.15, 0.7), '#fff', 3);
        break;
      case 'saludo':
        cam.OY = h * 0.6;
        base(0, 0, 1.4, 1.4);
        drawFlag(ctx, P(0.7, 0.7, 0));
        break;
      default:
    }
  });
}

export function paintHuman(canvas, charId) {
  iconCanvas(canvas, (ctx, w, h) => {
    const ch = CHARACTERS[charId];
    cam.Z = 1;
    const fh = Math.min(h - 14, w * 1.9);
    drawPerson(ctx, { x: w / 2, y: h - 8 }, fh, '#4F7CAC', ch.color, ch.id, 1);
  });
}

export function paintBombo(canvas, s = 10) {
  iconCanvas(canvas, (ctx, w, h) => {
    const u = Math.min(w / 3.3, h / 1.5);
    drawBombo(ctx, { x: w / 2 + 0.05 * u, y: h - 10 }, u, 1, 0, false, s, 0);
  });
}

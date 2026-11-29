// Pantallas de DOM: personaje, mapa, escena, briefing y resultado.
import { CHARACTERS, CHARACTER_IDS } from '../data/characters.js';
import { SCENES } from '../data/scenes.js';
import { LEVELS, LEVEL_IDS } from '../sim/levels.js';
import { levelRecord } from './storage.js';
import { paintBombo, paintHuman } from './render.js';

const $ = (id) => document.getElementById(id);

export function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id));
  const el = $(id);
  if (el) el.scrollTop = 0;
}

const fmtInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const stars = (n) => [1, 2, 3].map((i) => `<span class="${i <= n ? 'f' : ''}">★</span>`).join('');

/* ---------------- seleccion de personaje ---------------- */
export function renderSelect(profile, onPick) {
  const root = $('screen-select');
  root.innerHTML = `
    <span class="big-title">Cuida<br>tu Kaiju</span>
    <span class="ribbon">MUNDO 1 · PRADERA DE LA GRANJA</span>
    <canvas class="mascot" id="sel-bombo" aria-hidden="true"></canvas>
    <h2>Elige a tu cuidador</h2>
    <div class="chars" role="radiogroup" aria-label="Cuidador">
      ${CHARACTER_IDS.map((id) => {
        const c = CHARACTERS[id];
        return `<button class="char" role="radio" aria-checked="${profile.character === id}" data-id="${id}">
          <canvas aria-hidden="true"></canvas><b>${c.name}</b><span class="sw" style="background:${c.color}"></span><small>${c.colorName}</small></button>`;
      }).join('')}
    </div>
    <div class="hint">Los tres tienen el mismo rol y las mismas capacidades.</div>`;
  paintBombo($('sel-bombo'), 10);
  root.querySelectorAll('.char').forEach((b) => {
    paintHuman(b.querySelector('canvas'), b.dataset.id);
    b.addEventListener('click', () => onPick(b.dataset.id));
  });
}

/* ---------------- mapa del mundo ---------------- */
export function renderMap(profile, h) {
  const root = $('screen-map');
  const ch = CHARACTERS[profile.character] || CHARACTERS.sofia;
  const done = levelRecord(profile, 4).stars > 0;
  root.innerHTML = `
    <div class="topline">
      <div class="who"><canvas aria-hidden="true"></canvas><span><small>Cuidador</small><b>${ch.name}</b></span></div>
      <div class="fichas" title="Fichas de obra"><i class="coin"></i><span id="m-fichas">${fmtInt(profile.fichas)}</span> fichas</div>
    </div>
    <div class="maphead">
      <span class="ribbon">MUNDO 1</span><br>
      <span class="big-title">Pradera de la Granja</span>
      <canvas class="mascot" id="map-bombo" aria-hidden="true"></canvas>
    </div>
    <div class="levels" id="m-levels">
      ${done ? '<div class="banner"><b>Mundo 1 completo</b>Ya tienes casa para un kaiju… excepto el sofá.</div>' : ''}
      ${LEVEL_IDS.map((id) => {
        const L = LEVELS[id];
        const r = levelRecord(profile, id);
        const locked = id > profile.unlocked;
        const lockIcon =
          '<svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="#fff" stroke-width="2.4"/></svg>';
        return `<button class="lvl ${locked ? 'locked' : ''}" data-id="${id}" ${locked ? 'aria-disabled="true"' : ''} aria-label="Nivel ${id}: ${L.name}. ${locked ? 'Bloqueado: gana el nivel anterior' : r.stars + ' estrellas'}">
          <span class="num">${locked ? lockIcon : id}</span>
          <span><span class="nm">${L.name}</span><div class="meta">${L.minutes} · obra ${L.budget}${r.best ? ` · mejor ${fmtInt(r.best)}` : ''}${r.rank ? `<span class="rank">${r.rank}</span>` : ''}</div></span>
          <span class="stars" aria-hidden="true">${stars(r.stars)}</span>
        </button>`;
      }).join('')}
    </div>
    `;
  paintHuman(root.querySelector('.who canvas'), ch.id);
  paintBombo($('map-bombo'), 10);
  root.querySelectorAll('.lvl').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.classList.contains('locked')) return;
      h.onLevel(+b.dataset.id);
    }),
  );
}

/* ---------------- tarjeta de escena ---------------- */
export function renderScene(sceneId, { onDone }) {
  const sc = SCENES[sceneId];
  const root = $('screen-scene');
  const narr = sc.remate ? `«${sc.narration}»<span class="remate">${sc.remate}</span>` : `«${sc.narration}»`;
  root.innerHTML = `
    <div class="frame"><img src="${sc.img}" alt="${sc.title}. ${sc.ribbon}. ${sc.narration} ${sc.remate || ''}"></div>
    <div class="caption"><span class="tag">ESC 0${sceneId} · ${sc.title}</span>
      <p class="narr">${narr}</p></div>
    <div class="row"><button class="btn ghost" id="sc-skip">Saltar</button><button class="btn" id="sc-go">Continuar</button></div>`;
  $('sc-skip').addEventListener('click', onDone);
  $('sc-go').addEventListener('click', onDone);
  $('sc-go').focus();
}

/* ---------------- briefing ---------------- */
export function renderBrief(levelId, { onPlay, onBack }) {
  const L = LEVELS[levelId];
  const b = L.brief;
  const root = $('screen-brief');
  root.innerHTML = `
    <div class="center"><span class="ribbon">NIVEL ${L.id} · ${L.minutes}</span></div>
    <span class="big-title">${L.name}</span>
    <div class="card"><h3>Objetivo</h3><p>${b.objective}</p></div>
    <div class="card"><h3>Mecánica nueva</h3><p>${b.mechanic}</p></div>
    <div class="two">
      <div class="card win"><h3>Victoria</h3><p>${b.win}</p></div>
      <div class="card lose"><h3>Derrota</h3><p>${b.lose}</p></div>
    </div>
    <div class="card"><h3>Estrellas</h3><ul class="starlist">
      <li><b>★</b>Ganar el nivel.</li><li><b>★★</b>${b.star2}</li><li><b>★★★</b>${b.star3}</li></ul></div>
    <div class="chips"><span>Presupuesto de obra ${L.budget}</span><span>2 predicciones (quiz)</span><span>Reintento gratis</span></div>
    <div class="row"><button class="btn ghost" id="b-back">Mapa</button><button class="btn" id="b-play">Jugar</button></div>`;
  $('b-back').addEventListener('click', onBack);
  $('b-play').addEventListener('click', onPlay);
  $('b-play').focus();
}

/* ---------------- resultado ---------------- */
function hint(levelId) {
  return (
    {
      1: 'Construye SU CORRAL con el bebedero adentro y llama a Bombo enseguida: va por el camino más barato. Con la vista previa verás su ruta.',
      2: 'En el barro Rt = escala / 4: con escala 10 se hunde. Pon losas en la ruta y excava el lago más cerca de Bombo.',
      3: 'Bombo come mientras se enfría. Pega SU DUCHITA al comedero y despacha un convoy cuando el silo baje.',
      4: 'Mueve la bandera hasta que el arco no toque edificios, construye el búnker cerca de las personas y evacúalas pronto: las 3 deben estar dentro al saludo.',
    }[levelId] || ''
  );
}

export function renderResult(levelId, res, info, h) {
  const L = LEVELS[levelId];
  const root = $('screen-result');
  const b = L.brief;
  const next = levelId < LEVEL_IDS[LEVEL_IDS.length - 1];
  if (res.win) {
    const s = res.score;
    const labels = ['Nivel superado', b.star2, b.star3];
    root.innerHTML = `
      <div class="center"><span class="ribbon">NIVEL ${L.id} · ${L.name}</span></div>
      <span class="big-title">¡Nivel superado!</span>
      <div class="starrow" role="img" aria-label="${res.stars} de 3 estrellas">${stars(res.stars)}</div>
      <div class="score"><span class="p">${fmtInt(s.P)}</span><span class="rk ${s.rank}" aria-label="Rango ${s.rank}">${s.rank}</span></div>
      <div class="card"><ul class="obj">
        ${labels
          .map(
            (t, i) =>
              `<li><span class="ck ${res.objectives[i] ? 'y' : 'n'}" aria-hidden="true">${res.objectives[i] ? '✓' : '✕'}</span><span>${'★'.repeat(i + 1)} ${t} <b class="sr">${res.objectives[i] ? 'cumplido' : 'no cumplido'}</b></span></li>`,
          )
          .join('')}
      </ul></div>
      <div class="card"><div class="brk">
        <span>Obra gastada: ${res.G} de ${res.B}</span><span>Eficiencia obra: ${Math.round(s.eB * 100)}%</span>
        <span>Tiempo: ${res.T.toFixed(1).replace('.', ',')} s</span><span>Eficiencia tiempo: ${Math.round(s.eT * 100)}%</span>
        <span>Sin daños evitables: ${s.d ? 'sí' : 'no'}</span><span>Predicciones acertadas: ${s.c} de 2</span></div></div>
      <div class="center"><span class="ribbon"><i class="coin"></i> +${info.fichas} fichas${info.newBest ? ' · NUEVO RÉCORD' : ''}</span></div>
      <div class="row">
        <button class="btn orange" id="r-retry">Reintentar</button>
        <button class="btn purple" id="r-map">Mapa</button>
        <button class="btn full" id="r-next">${next ? 'Siguiente nivel' : 'Cerrar el Mundo 1'}</button>
      </div>`;
    $('r-next').addEventListener('click', h.onNext);
  } else {
    root.innerHTML = `
      <div class="center"><span class="ribbon">NIVEL ${L.id} · ${L.name}</span></div>
      <span class="big-title">No fue suficiente</span>
      <div class="reason">${res.reason}</div>
      <div class="card"><h3>Pista</h3><p>${hint(levelId)}</p></div>
      <div class="card"><h3>Condición de victoria</h3><p>${b.win}</p></div>
      <div class="row">
        <button class="btn full" id="r-retry">Reintentar (gratis)</button>
        <button class="btn purple full" id="r-map">Volver al mapa</button>
      </div>`;
  }
  $('r-retry').addEventListener('click', h.onRetry);
  $('r-map').addEventListener('click', h.onMap);
  $('r-retry').focus();
}

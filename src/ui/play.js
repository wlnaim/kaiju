// Pantalla de juego: canvas isometrico, HUD, catalogo, vista previa, quiz, pausa y bucle de tiempo.
// La UI solo lee el estado de la sim y despacha acciones.
import { createState, dispatch, step, canPlace, canDo, previewPath } from '../sim/sim.js';
import { TICK, CATALOG, EFFECTS } from '../sim/config.js';
import { QUESTIONS } from '../sim/quiz.js';
import { createRenderer, paintIcon } from './render.js';
import { createHud, updateAlert } from './hud.js';

const ICONS = {
  map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-4"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4.4" height="15" rx="1"/><rect x="13.6" y="4.5" width="4.4" height="15" rx="1"/></svg>',
  fast: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 5l8 7-8 7zM12 5l8 7-8 7z"/></svg>',
};

const ACTION_BTN = {
  1: { type: 'call', label: 'Llamar' },
  3: { type: 'convoy', label: 'Convoy' },
  4: { type: 'evacuate', label: 'Evacuar' },
};

const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * Arranca un nivel dentro de `root`.
 * handlers: { onExit(), onResult(result), onRetry() }
 */
export function startPlay(root, levelId, { character, handlers }) {
  let st = createState(levelId);
  const level = st.level;
  const act = ACTION_BTN[levelId];
  const palette = [...level.pieces, ...(levelId === 4 ? ['saludo'] : [])];

  root.innerHTML = `
    <header class="topbar">
      <button class="icon-btn" id="b-map" aria-label="Volver al mapa">${ICONS.map}</button>
      <div class="ttl"><small>NIVEL ${level.id} · MUNDO 1</small>${level.name}</div>
      <div class="chip" id="chip-budget" title="Presupuesto de obra restante"><i class="coin"></i><b id="t-budget">0</b><small id="t-budget-of"></small></div>
      <div class="chip" id="chip-time" title="Tiempo de simulación">0:00</div>
    </header>
    <div class="hud" id="hud"></div>
    <div class="alert" id="alert" aria-live="polite"></div>
    <div class="stage" id="stage"><canvas id="cv" aria-label="Escena de construcción isométrica"></canvas><div class="toast" id="toast"></div><div id="fx"></div></div>
    <div class="dock">
      <div class="palette" id="palette"></div>
      <div class="pbar"><div class="info" id="pinfo"></div><button class="btn" id="b-build" disabled>Construir</button></div>
      <div class="actions">
        <button class="btn ghost sm" id="b-undo">${ICONS.undo}<span>Deshacer</span></button>
        <button class="btn orange" id="b-main">${ICONS.play}<span>Iniciar</span></button>
        <button class="btn ghost sm" id="b-speed" title="Velocidad de simulación">${ICONS.fast}<span id="t-speed">x1</span></button>
        <button class="btn purple" id="b-act" ${act ? '' : 'hidden'}><span id="t-act">${act ? act.label : ''}</span></button>
      </div>
    </div>`;
  const $ = (id) => root.querySelector(`#${id}`);
  const canvas = $('cv');
  const renderer = createRenderer(canvas);
  const hud = createHud($('hud'), level);
  const alertCache = {};
  const ui = { character, preview: null, path: null, pulse: 0, shake: 0, swing: 0 };
  let selected = null;
  let paused = false;
  let speed = 1;
  let acc = 0;
  let last = performance.now();
  let raf = 0;
  let modalOpen = false;
  let lastEvent = 0;
  let endedAt = null;
  let reported = false;
  let pulseStart = -9;
  let shakeUntil = -9;
  let pathVersion = -1;
  let fxQueue = [];
  let fxUntil = 0;
  let toastTimer = 0;

  /* ---------------- paleta ---------------- */
  const pal = $('palette');
  pal.innerHTML = palette
    .map((t) => {
      const c = t === 'saludo' ? { name: 'SALUDO', cost: 0, w: 1, h: 1 } : CATALOG[t];
      const costTxt = t === 'saludo' ? 'gratis' : t === 'piso' ? '10/losa' : c.cost;
      return `<button class="pcard" data-t="${t}" aria-pressed="false" aria-label="${c.name}, coste ${costTxt}"><canvas></canvas><b>${c.name.replace('SU ', '').replace('TU ', '')}</b><small>${t === 'saludo' ? '' : '<i class="coin"></i>'}${costTxt}</small></button>`;
    })
    .join('');
  pal.querySelectorAll('.pcard').forEach((b) => {
    paintIcon(b.querySelector('canvas'), b.dataset.t);
    b.addEventListener('click', () => selectPiece(selected === b.dataset.t ? null : b.dataset.t));
  });

  function selectPiece(t) {
    selected = t;
    ui.preview = null;
    pal.querySelectorAll('.pcard').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.t === t)));
    refreshBar();
  }

  /* ---------------- vista previa y construccion ---------------- */
  function anchorFor(piece, tx, ty) {
    const c = CATALOG[piece];
    const ax = Math.max(0, Math.min(6 - c.w, tx - Math.floor((c.w - 1) / 2)));
    const ay = Math.max(0, Math.min(8 - c.h, ty - Math.floor((c.h - 1) / 2)));
    return { ax, ay };
  }

  function setPreview(tx, ty) {
    const { ax, ay } = anchorFor(selected, tx, ty);
    const c = canPlace(st, selected, ax, ay);
    const cat = CATALOG[selected];
    ui.preview = { piece: selected, x: ax, y: ay, w: cat.w, h: cat.h, ok: c.ok, reason: c.reason, cost: c.cost, tiles: c.tiles };
    refreshBar();
  }

  function confirmBuild() {
    const pv = ui.preview;
    if (!pv || !pv.ok) return;
    const r = dispatch(st, { type: 'place', piece: pv.piece, x: pv.x, y: pv.y });
    if (r.ok) {
      toast(`${CATALOG[pv.piece].name} construido (-${pv.cost})`);
      ui.preview = null;
      if (!['camino', 'piso'].includes(pv.piece)) selectPiece(null);
      refreshBar();
    } else toast(r.reason);
  }

  function refreshBar() {
    const info = $('pinfo');
    const btn = $('b-build');
    const left = st.budget - st.spent;
    if (selected === 'saludo') {
      info.innerHTML = '<b>Punto de saludo (gratis)</b><br>Toca una casilla libre: Bombo moverá la cola hacia el lado opuesto.';
      btn.hidden = true;
      return;
    }
    btn.hidden = false;
    if (!selected) {
      info.innerHTML = st.phase === 'plan' ? '<b>Planificación</b><br>Elige una pieza del catálogo y toca una casilla.' : '<b>Simulación en curso</b><br>Aún puedes construir: elige una pieza.';
      btn.disabled = true;
      return;
    }
    const cat = CATALOG[selected];
    const pv = ui.preview;
    if (!pv) {
      info.innerHTML = `<b>${cat.name} · ${cat.w}×${cat.h} · coste ${cat.cost}</b><br>${cat.blurb}. Toca una casilla.`;
      btn.disabled = true;
    } else if (pv.ok) {
      info.innerHTML = `<b>${cat.name} · huella ${cat.w}×${cat.h} · coste ${pv.cost}</b><br><span class="good">Listo: quedarán ${left - pv.cost} de obra.</span>`;
      btn.disabled = false;
    } else {
      info.innerHTML = `<b>${cat.name} · huella ${cat.w}×${cat.h} · coste ${pv.cost}</b><br><span class="bad">No se puede: ${pv.reason}.</span>`;
      btn.disabled = true;
    }
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), 1800);
  }

  /* ---------------- entrada ---------------- */
  canvas.addEventListener('pointerdown', (e) => {
    if (modalOpen || paused || st.phase === 'ended') return;
    const tile = renderer.tileAt(e.clientX, e.clientY);
    if (!tile || !selected) return;
    if (selected === 'saludo') {
      const r = dispatch(st, { type: 'saludo', x: tile.x, y: tile.y });
      if (!r.ok) toast(r.reason);
      return;
    }
    const { ax, ay } = anchorFor(selected, tile.x, tile.y);
    if (ui.preview && ui.preview.ok && ui.preview.x === ax && ui.preview.y === ay) confirmBuild();
    else setPreview(tile.x, tile.y);
  });
  $('b-build').addEventListener('click', confirmBuild);
  $('b-undo').addEventListener('click', () => {
    const r = dispatch(st, { type: 'undo' });
    if (!r.ok) toast(r.reason);
    ui.preview = null;
    refreshBar();
  });
  $('b-map').addEventListener('click', () => (st.phase === 'run' ? openPause() : handlers.onExit()));
  $('b-main').addEventListener('click', () => {
    if (st.phase === 'plan') {
      dispatch(st, { type: 'start' });
      ui.preview = null;
      if (selected && selected !== 'saludo') selectPiece(null);
    } else if (st.phase === 'run') openPause();
  });
  $('b-speed').addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1;
    $('t-speed').textContent = `x${speed}`;
  });
  if (act) {
    $('b-act').addEventListener('click', () => {
      const r = dispatch(st, { type: act.type });
      if (!r.ok) toast(r.reason);
    });
  }
  const onKey = (e) => {
    if (modalOpen) return;
    if (e.key === 'Enter') confirmBuild();
    else if (e.key === 'Escape') {
      if (ui.preview) {
        ui.preview = null;
        refreshBar();
      } else if (selected) selectPiece(null);
    } else if (e.key === 'u' || e.key === 'U') $('b-undo').click();
    else if (e.key === 'p' || e.key === 'P') $('b-main').click();
  };
  window.addEventListener('keydown', onKey);

  /* ---------------- modales ---------------- */
  function openModal(html) {
    const m = document.createElement('div');
    m.className = 'modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="box">${html}</div>`;
    root.appendChild(m);
    modalOpen = true;
    const first = m.querySelector('button');
    if (first) first.focus();
    return m;
  }
  function closeModal(m) {
    m.remove();
    modalOpen = false;
    last = performance.now();
  }

  function openQuiz() {
    const pend = st.quiz.pending;
    const q = QUESTIONS[pend.id];
    const letters = ['A', 'B', 'C'];
    const m = openModal(`
      <div class="kick">Predicción ${pend.slot + 1} de 2 · el tiempo está en pausa</div>
      <h3>${q.q}</h3>
      <div class="opts">${q.options.map((o, i) => `<button class="opt" data-i="${i}"><span class="l">${letters[i]}</span><span>${o}</span></button>`).join('')}</div>
      <div id="qres"></div>`);
    modalOpen = true;
    m.querySelectorAll('.opt').forEach((b) =>
      b.addEventListener('click', () => {
        const r = dispatch(st, { type: 'answer', choice: +b.dataset.i });
        m.querySelectorAll('.opt').forEach((o, i) => {
          o.disabled = true;
          if (i === r.answer) o.classList.add('right');
          else if (o === b) o.classList.add('wrong');
          else o.classList.add('dim');
        });
        m.querySelector('#qres').innerHTML = `<div class="explain"><b class="${r.correct ? 'good' : 'bad'}">${r.correct ? '¡Acertaste!' : 'Casi.'}</b> ${r.why}${r.correct ? '' : ' Equivocarse no impide ganar: solo resta la racha.'}</div><button class="btn" style="margin-top:8px;width:100%" id="qgo">Continuar</button>`;
        m.querySelector('#qgo').addEventListener('click', () => closeModal(m));
        m.querySelector('#qgo').focus();
      }),
    );
  }

  function openPause() {
    if (modalOpen || paused) return;
    paused = true;
    const m = openModal(`<div class="pause-menu"><div class="big-title">Pausa</div>
      <button class="btn" id="p-go">Continuar</button>
      <button class="btn orange" id="p-retry">Reintentar nivel</button>
      <button class="btn purple" id="p-map">Volver al mapa</button></div>`);
    const resume = () => {
      paused = false;
      closeModal(m);
    };
    m.querySelector('#p-go').addEventListener('click', resume);
    m.querySelector('#p-retry').addEventListener('click', () => {
      paused = false;
      closeModal(m);
      handlers.onRetry();
    });
    m.querySelector('#p-map').addEventListener('click', () => {
      paused = false;
      closeModal(m);
      handlers.onExit();
    });
  }

  /* ---------------- efectos ---------------- */
  function showFx(key, now) {
    const e = EFFECTS[key];
    if (!e) return;
    const box = $('fx');
    box.innerHTML = `<div class="fx"><span class="big-title">${e.title}</span><span class="ribbon">${e.ribbon}</span></div>`;
    fxUntil = now + 2.7;
  }

  function processEvents(now) {
    for (const ev of st.events) {
      if (ev.id <= lastEvent) continue;
      lastEvent = ev.id;
      if (ev.type === 'effect') fxQueue.push(ev.key);
      else if (ev.type === 'estiron') {
        pulseStart = now;
        shakeUntil = now + 0.8;
        toast('¡ESTIRÓN!');
      } else if (ev.type === 'alert') {
        shakeUntil = now + 0.35;
        toast(ev.text);
      }
    }
    if (fxQueue.length && now >= fxUntil) showFx(fxQueue.shift(), now);
    else if (now >= fxUntil && $('fx').firstChild) $('fx').innerHTML = '';
  }

  /* ---------------- bucle ---------------- */
  function frame(nowMs) {
    raf = requestAnimationFrame(frame);
    const dtReal = Math.min(0.1, Math.max(0, (nowMs - last) / 1000));
    last = nowMs;
    const now = nowMs / 1000;
    if (st.phase === 'run' && !paused && !modalOpen && !st.quiz.pending) {
      acc += dtReal * speed;
      let n = 0;
      while (acc >= TICK && n < 16 && st.phase === 'run' && !st.quiz.pending) {
        step(st, TICK);
        acc -= TICK;
        n++;
      }
    }
    if (st.quiz.pending && !modalOpen) openQuiz();
    processEvents(now);

    if (st.phase === 'plan' && pathVersion !== st.gridVersion) {
      pathVersion = st.gridVersion;
      ui.path = previewPath(st);
    } else if (st.phase !== 'plan') ui.path = null;
    ui.pulse = Math.max(0, 1 - (now - pulseStart) / 1.2);
    ui.shake = Math.max(0, shakeUntil - now) > 0 ? Math.min(1, (shakeUntil - now) * 2) : 0;
    if (st.levelId === 4 && st.lv.swing) {
      ui.swing = now - (ui.swingStart ?? (ui.swingStart = now));
      ui.shake = Math.max(ui.shake, ui.swing < 1.8 ? 1 : 0);
    }

    // HUD
    $('t-budget').textContent = st.budget - st.spent;
    $('t-budget-of').textContent = `/${st.budget}`;
    $('chip-time').textContent = fmtTime(st.t);
    hud.update(st);
    updateAlert($('alert'), st, alertCache);
    syncControls();
    renderer.render(st, ui, now);

    if (st.phase === 'ended' && !reported) {
      if (endedAt === null) endedAt = now;
      const wait = st.levelId === 4 ? 2.6 : st.result.win ? 1.2 : 1.0;
      if (now - endedAt >= wait) {
        reported = true;
        handlers.onResult(st.result, st);
      }
    }
  }

  const ctl = { mainIcon: '', mainText: '', actText: '', actDis: null, undoDis: null };
  function syncControls() {
    const main = $('b-main');
    const isPlan = st.phase === 'plan';
    const text = isPlan ? 'Iniciar' : 'Pausa';
    const icon = isPlan ? ICONS.play : ICONS.pause;
    if (ctl.mainText !== text) {
      ctl.mainText = text;
      main.innerHTML = `${icon}<span>${text}</span>`;
    }
    main.disabled = st.phase === 'ended';
    const undoDis = !(isPlan && st.undo.length > 0);
    if (ctl.undoDis !== undoDis) {
      ctl.undoDis = undoDis;
      $('b-undo').disabled = undoDis;
    }
    if (act) {
      const dis = !canDo(st, act.type);
      if (ctl.actDis !== dis) {
        ctl.actDis = dis;
        $('b-act').disabled = dis;
      }
      const label = levelId === 3 ? `${act.label} (${st.lv.convoysLeft})` : act.label;
      if (ctl.actText !== label) {
        ctl.actText = label;
        $('t-act').textContent = label;
      }
    }
    // piezas ya construidas (una sola por nivel)
    pal.querySelectorAll('.pcard').forEach((b) => {
      const t = b.dataset.t;
      const built = ['corral', 'lago', 'comedero', 'duchita', 'bunker'].includes(t) && st.pieces.some((p) => p.type === t && !p.fixed);
      const poor = t !== 'saludo' && CATALOG[t].cost > st.budget - st.spent;
      b.disabled = built || poor || st.phase === 'ended';
    });
  }

  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(canvas);
  renderer.resize();
  refreshBar();
  raf = requestAnimationFrame(frame);

  return {
    get state() {
      return st;
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      root.innerHTML = '';
    },
  };
}

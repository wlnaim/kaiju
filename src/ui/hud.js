// HUD de medidores (GDD 6.3). Alertas con icono + texto + color (no solo color; GDD 13).
import { meters, alerts } from '../sim/sim.js';
import { forecastTable } from '../sim/levelLogic.js';
import { WARN, CRIT } from '../sim/config.js';

const SVG = {
  bone: '<svg class="mi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fde5c4" stroke="#1b1b22" stroke-width="1.5"/><path d="M6.5 14.5l11-5" stroke="#b8651b" stroke-width="3.2" stroke-linecap="round"/><circle cx="6" cy="14.5" r="2" fill="#b8651b"/><circle cx="18" cy="9.5" r="2" fill="#b8651b"/></svg>',
  therm: '<svg class="mi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#f8c4c4" stroke="#1b1b22" stroke-width="1.5"/><rect x="10.3" y="4.5" width="3.4" height="10" rx="1.7" fill="#fff" stroke="#c62828" stroke-width="1.2"/><circle cx="12" cy="16.5" r="3" fill="#e53935"/></svg>',
  silo: '<svg class="mi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#d9eec6" stroke="#1b1b22" stroke-width="1.5"/><path d="M8 17V9a4 4 0 018 0v8z" fill="#7cc24a" stroke="#2e6b17" stroke-width="1.2"/></svg>',
  heart: '<svg class="mi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#fbd3e0" stroke="#1b1b22" stroke-width="1.5"/><path d="M12 18s-5.5-3.3-5.5-7a3 3 0 015.5-1.6A3 3 0 0117.5 11c0 3.7-5.5 7-5.5 7z" fill="#c8566f"/></svg>',
  bolt: '<svg class="mi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#dcd2f7" stroke="#1b1b22" stroke-width="1.5"/><path d="M13.5 4.5L7.5 13h4l-1 6.5 6-8.5h-4z" fill="#7a55d6"/></svg>',
};

const fmt = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace('.', ',');
const cls3 = (v) => (v > CRIT ? 'crit' : v > WARN ? 'warn' : 'ok');
const word3 = (v) => (v > CRIT ? 'CRÍTICA' : v > WARN ? 'SOBRECARGA' : 'OK');

function markers(list) {
  return list.map((p) => `<u style="left:${p}%"></u>`).join('');
}

export function createHud(container, level) {
  const has = (k) => level.meters.includes(k);
  let html = '';
  if (has('soporte')) {
    html += `<div class="m wide" data-k="soporte">${SVG.bone}
      <div><div class="mt"><span id="h-sop-t">SOPORTE · TERRENO / HUESOS</span></div>
      <div class="pair">
        <div><div class="bar" id="h-rt"><i></i>${markers([50, 75])}</div><div class="sub">TERRENO <b class="val" id="h-rt-v">0</b> <em id="h-rt-w"></em></div></div>
        <div><div class="bar" id="h-rh"><i></i>${markers([50, 75])}</div><div class="sub">HUESOS <b class="val" id="h-rh-v">0</b> <em id="h-rh-w"></em></div></div>
      </div></div></div>`;
    if (level.id === 2) html += '<div class="forecast" id="h-fc"></div>';
  }
  if (has('temperatura')) {
    html += `<div class="m" data-k="temp">${SVG.therm}<div><div class="mt"><span>TEMPERATURA</span><em id="h-t-w"></em></div>
      <div class="bar" id="h-t"><i></i>${markers([80, 90])}</div><div class="sub" id="h-t-v">0 / 100</div></div></div>`;
  }
  if (has('hambre')) {
    html += `<div class="m" data-k="hambre">${SVG.silo}<div><div class="mt"><span>HAMBRE · SILO</span><em id="h-s-w"></em></div>
      <div class="bar" id="h-s"><i></i></div><div class="sub" id="h-s-v">0 M</div></div></div>`;
  }
  if (has('caos')) {
    html += `<div class="m wide" data-k="caos">${SVG.bolt}<div><div class="mt"><span>CAOS · PRONÓSTICO DEL ARCO</span><em id="h-c-w"></em></div>
      <div class="bar purple" id="h-c"><i></i></div><div class="sub" id="h-c-v">0</div></div></div>`;
  }
  if (has('felicidad')) {
    html += `<div class="m" data-k="feliz">${SVG.heart}<div><div class="mt"><span>FELICIDAD</span><em id="h-f-v">0%</em></div>
      <div class="bar pink" id="h-f"><i></i></div></div></div>`;
  }
  container.innerHTML = html;
  const $ = (id) => container.querySelector(`#${id}`);
  const el = {
    rt: $('h-rt'), rtv: $('h-rt-v'), rtw: $('h-rt-w'), rh: $('h-rh'), rhv: $('h-rh-v'), rhw: $('h-rh-w'), sopt: $('h-sop-t'), fc: $('h-fc'),
    t: $('h-t'), tv: $('h-t-v'), tw: $('h-t-w'),
    s: $('h-s'), sv: $('h-s-v'), sw: $('h-s-w'),
    c: $('h-c'), cv: $('h-c-v'), cw: $('h-c-w'),
    f: $('h-f'), fv: $('h-f-v'),
  };
  const cache = new Map();
  const setText = (e, v) => {
    if (!e || cache.get(e) === v) return;
    cache.set(e, v);
    e.textContent = v;
  };
  const setCls = (e, v) => {
    if (!e || cache.get(`c${e.id}`) === v) return;
    cache.set(`c${e.id}`, v);
    e.className = v;
  };
  const setBar = (b, pct, c, extra = '') => {
    if (!b) return;
    b.firstElementChild.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    setCls(b, `bar ${c} ${extra}`.trim());
  };
  let fcBuilt = false;

  function update(st) {
    const m = meters(st);
    if (m.soporte) {
      const { rt, rh, forecast, s } = m.soporte;
      setText(el.sopt, forecast ? `SOPORTE · PRONÓSTICO ESCALA ${s}` : 'SOPORTE · TERRENO / HUESOS');
      setBar(el.rt, (rt / 2) * 100, cls3(rt));
      setBar(el.rh, (rh / 2) * 100, cls3(rh));
      setText(el.rtv, fmt(rt));
      setText(el.rhv, fmt(rh));
      setText(el.rtw, word3(rt));
      setText(el.rhw, word3(rh));
      if (el.rtw) el.rtw.className = `st-${cls3(rt)}`;
      if (el.rhw) el.rhw.className = `st-${cls3(rh)}`;
    }
    if (el.fc && !fcBuilt) {
      fcBuilt = true;
      const rows = forecastTable(st);
      el.fc.innerHTML =
        '<b>TERRENO A ESCALA 10:</b>' +
        rows.map((r) => `<span class="${cls3(r.key === 'lake' ? r.rh : r.rt)}">${r.label} ${fmt(r.key === 'lake' ? r.rh : r.rt)}${r.key === 'lake' ? ' (huesos)' : ''}</span>`).join('');
    }
    if (m.temperatura !== undefined) {
      const T = m.temperatura;
      const c = T >= 90 ? 'crit' : T >= 80 ? 'warn' : 'ok';
      setBar(el.t, T, c);
      setText(el.tv, `${Math.round(T)} / 100`);
      setText(el.tw, T >= 90 ? 'CRÍTICA' : T >= 80 ? 'ALTA' : 'NORMAL');
      if (el.tw) el.tw.className = `st-${c}`;
    }
    if (m.hambre) {
      const h = m.hambre;
      const c = h.silo <= 0 ? 'crit' : h.autonomy < 12 ? 'warn' : 'ok';
      setBar(el.s, (h.silo / h.cap) * 100, c, 'green');
      setText(el.sv, `${h.silo.toFixed(1).replace('.', ',')} M · ${Math.round(h.autonomy)} s · ENTREG. ${h.delivered}/${h.need} M`);
      setText(el.sw, h.silo <= 0 ? 'VACÍO' : h.autonomy < 12 ? 'BAJO' : 'OK');
      if (el.sw) el.sw.className = `st-${c}`;
    }
    if (m.caos) {
      const k = m.caos;
      const c = k.hits === 0 ? 'ok' : k.exposed.length ? 'crit' : 'warn';
      setBar(el.c, k.pct * 100, 'purple');
      const names = k.structs.map((s) => s.toUpperCase());
      setText(el.cv, k.hits === 0 ? 'ARCO LIBRE: nada dentro' : `${k.exposed.length} persona(s) · ${names.length ? names.join(', ') : 'sin edificios'} dentro del arco`);
      setText(el.cw, `${k.hits}/${k.total}`);
      if (el.cw) el.cw.className = `st-${c}`;
    }
    if (m.felicidad !== undefined) {
      setBar(el.f, m.felicidad, 'pink');
      setText(el.fv, `${Math.round(m.felicidad)}%`);
    }
  }
  return { update };
}

/** Linea de alerta: icono + texto + color. */
export function updateAlert(box, st, cache) {
  const list = alerts(st);
  const order = { crit: 0, warn: 1, info: 2 };
  list.sort((a, b) => order[a.level] - order[b.level]);
  const a = list[0];
  const key = a ? `${a.level}|${a.text}` : '';
  if (cache.key === key) return;
  cache.key = key;
  if (!a) {
    box.className = 'alert';
    box.innerHTML = '';
    return;
  }
  box.className = `alert ${a.level}`;
  box.setAttribute('role', a.level === 'crit' ? 'alert' : 'status');
  box.innerHTML = `<span class="ic" aria-hidden="true">${a.icon}</span><span>${a.text}</span>`;
}

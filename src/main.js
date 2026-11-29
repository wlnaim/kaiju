// Controlador del flujo: personaje -> mapa -> [escena] -> briefing -> nivel -> resultado -> [escena].
import * as store from './ui/storage.js';
import { LEVELS, LEVEL_IDS } from './sim/levels.js';
import { showScreen, renderSelect, renderMap, renderScene, renderBrief, renderResult } from './ui/screens.js';
import { startPlay } from './ui/play.js';

const LAST = LEVEL_IDS[LEVEL_IDS.length - 1];
let profile = store.load();
let play = null;

function stopPlay() {
  if (play) {
    play.destroy();
    play = null;
  }
}

function goSelect() {
  stopPlay();
  showScreen('screen-select'); // visible antes de dibujar: los iconos de canvas toman su tamano del DOM
  renderSelect(profile, (id) => {
    profile.character = id;
    store.save(profile);
    goMap();
  });
}

function goMap() {
  stopPlay();
  showScreen('screen-map');
  renderMap(profile, { onLevel: openLevel });
}

/** Muestra la tarjeta de escena la primera vez; despues continua directamente. */
function withScene(sceneId, next) {
  const key = `s${sceneId}`;
  if (!sceneId || profile.seen[key]) return next();
  profile.seen[key] = true;
  store.save(profile);
  showScreen('screen-scene');
  renderScene(sceneId, { onDone: next });
}

function openLevel(id) {
  withScene(LEVELS[id].scenes.before, () => openBrief(id));
}

function openBrief(id) {
  showScreen('screen-brief');
  renderBrief(id, { onPlay: () => launch(id), onBack: goMap });
}

function launch(id) {
  stopPlay();
  showScreen('screen-play');
  play = startPlay(document.getElementById('screen-play'), id, {
    character: profile.character,
    handlers: {
      onExit: goMap,
      onRetry: () => launch(id),
      onResult: (res) => showResult(id, res),
    },
  });
}

function showResult(id, res) {
  stopPlay();
  const info = res.win ? store.recordWin(profile, id, res, LAST) : { fichas: 0, newBest: false };
  const after = (cont) => (res.win ? withScene(LEVELS[id].scenes.after, cont) : cont());
  showScreen('screen-result');
  renderResult(id, res, info, {
    onRetry: () => launch(id),
    onMap: () => after(goMap),
    onNext: () => after(() => (id < LAST ? openLevel(id + 1) : goMap())),
  });
}

if (profile.character) goMap();
else goSelect();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

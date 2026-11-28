// 무한뽑기 시작점
import { VERSION, COIN_MAX } from './core/rules.js';
import { coinNow, formatPrecise, formatWhole, formatMax, msToNextTick } from './core/coins.js';
import { prepareLineage } from './core/game.js';
import { makeBigTest, BIG_TEST_ID } from './core/synthetic.js';
import { loadSave, writeSave, linStateFrom, linStateTo } from './core/save.js';
import { setupStage } from './ui/stage.js';
import { h } from './ui/dom.js';
import { primeAudio, setSoundEnabled } from './ui/fx.js';
import { setVolumes } from './audio/mixer.js';
import { initBgm, bgmForScreen } from './audio/bgm.js';
import { startScreen } from './screens/start.js';
import { pullScreen } from './screens/pull.js';
import { resultScreen } from './screens/result.js';
import { processScreen } from './screens/process.js';
import { bookScreen } from './screens/book.js';
import { creditScreen } from './screens/credit.js';
import { settingsScreen } from './screens/settings.js';

const SCREENS = {
  start: startScreen, pull: pullScreen, result: resultScreen, process: processScreen,
  book: bookScreen, credit: creditScreen, settings: settingsScreen,
};

const app = {
  version: VERSION,
  stage: document.getElementById('stage'),
  now: () => Date.now(),
  lineages: new Map(),   // id → 계통 데이터
  states: new Map(),     // id → 카드 상태
  order: [],             // 데이터 순서의 계통 id
  fmtMax: formatMax(),
};

// ---------------------------------------------------------------- 코인과 시계
app.coinUnits = () => coinNow(app.save.coin, app.now());
app.coinWhole = () => formatWhole(app.coinUnits());
app.coinPrecise = () => formatPrecise(app.coinUnits());
app.coinMax = COIN_MAX;

const tickers = new Set();
app.onTick = (fn) => { tickers.add(fn); return () => tickers.delete(fn); };
// 화면은 다음 0.1초 경계에 맞춰 갱신한다
function scheduleTick() {
  setTimeout(() => {
    tickers.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    scheduleTick();
  }, msToNextTick(app.now()) + 1);
}

// ---------------------------------------------------------------- 저장
app.persist = () => writeSave(localStorage, app.save);
app.persistLin = (id) => {
  app.save.lin[id] = linStateTo(app.lineages.get(id), app.states.get(id));
  app.persist();
};
app.L = (id) => app.lineages.get(id);
app.st = (id) => app.states.get(id);
app.openedIds = () => app.save.opened.filter((id) => app.lineages.has(id));
app.lockedIds = () => app.order.filter((id) => !app.save.opened.includes(id));

// ---------------------------------------------------------------- 화면 전환
let current = null;
app.go = (name, params = {}) => {
  if (current && current.destroy) current.destroy();
  app.stage.querySelectorAll('.overlay, .toast').forEach((x) => x.remove());
  const scr = h('div', { class: 'screen' });
  app.stage.querySelectorAll('.screen').forEach((x) => x.remove());
  app.stage.append(scr);
  bgmForScreen(name);
  current = SCREENS[name](app, scr, params) || {};
  current.name = name;
};

// ---------------------------------------------------------------- 시작
async function boot() {
  app.view = setupStage(app, document.getElementById('viewport'), app.stage);
  app.save = loadSave(localStorage, app.now());
  const au = app.save.audio;
  setSoundEnabled(au.sfx);
  setVolumes({ bgm: au.bgmVol, sfx: au.sfxVol });
  initBgm(au.bgm, au.theme);
  primeAudio();
  const idx = await (await fetch('data/lineages.json', { cache: 'no-cache' })).json();
  const all = await Promise.all(idx.lineages.map(async (m) => (await fetch(`data/${m.id}.json`)).json()));
  for (const json of all) {
    const L = prepareLineage(json);
    app.lineages.set(L.id, L);
    app.order.push(L.id);
    app.states.set(L.id, linStateFrom(L, app.save.lin[L.id]));
  }
  // 개발용 대형 시험 계통 (설정에서 켰을 때만)
  if (app.save.dev.bigTest && app.lineages.has('livestock')) {
    const L = prepareLineage(makeBigTest(app.L('livestock')));
    app.lineages.set(L.id, L);
    app.order.push(L.id);
    app.states.set(L.id, linStateFrom(L, app.save.lin[L.id]));
    if (!app.save.opened.includes(BIG_TEST_ID)) app.save.opened.push(BIG_TEST_ID);
  }
  if (!app.save.selected || !app.save.opened.includes(app.save.selected) || !app.lineages.has(app.save.selected)) app.save.selected = app.openedIds()[0];
  app.persist();
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) { /* 무시 */ } }
  app.stage.querySelector('.boot')?.remove();
  scheduleTick();
  app.go('start');
}

boot().catch((e) => {
  console.error(e);
  app.stage.innerHTML = '';
  app.stage.append(h('div', { class: 'boot' }, `불러오지 못했습니다: ${e.message}`));
});

window.__app = app; // 개발용

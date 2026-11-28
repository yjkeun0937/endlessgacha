// 무한뽑기 시작점
import { VERSION, COIN_MAX } from './core/rules.js';
import { coinNow, formatPrecise, formatWhole, formatMax, msToNextTick } from './core/coins.js';
import { prepareLineage, startLineage, lineagePhase, connTarget } from './core/game.js';
import { makeBigTest, BIG_TEST_ID } from './core/synthetic.js';
import { loadSave, writeSave, linStateFrom, linStateTo, SAVE_KEY } from './core/save.js';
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
  lineages: new Map(),   // id → 지금 쓰는 계통 데이터 (큰 계통이 시작 계통 단계면 시작 계통)
  fullLineages: new Map(), // id → 전체 계통 데이터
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
let resetting = false;
app.persist = () => (resetting ? false : writeSave(localStorage, app.save));
app.persistLin = (id) => {
  const L = app.lineages.get(id);
  const next = linStateTo(L, app.states.get(id));
  // 시작 계통 단계에서는 그 밖의 카드 기록(있다면)을 지우지 않고 남겨 둔다
  const prev = app.save.lin[id];
  if (prev && prev.cards && L.sub) {
    for (const [k, v] of Object.entries(prev.cards)) if (!L.keyIndex.has(k)) next.cards[k] = v;
  }
  app.save.lin[id] = next;
  app.persist();
};
// v0.9 이전부터 있던 ‘모든 저장 지우기’가 효과가 없던 까닭: 지운 뒤 다시 불러오기 전에 설정 화면이 저장을 다시 썼다.
// 초기화 중에는 저장하지 않는다.
app.resetGame = () => {
  resetting = true;
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ }
  location.reload();
};
app.L = (id) => app.lineages.get(id);
app.fullL = (id) => app.fullLineages.get(id) || app.lineages.get(id);
// v0.12 큰 계통의 단계: 'full' | 'start' | 'choose'. 저장 save.starts[id] = { si, full }
app.phase = (id) => lineagePhase(app.fullL(id), app.save.starts[id]);
// 저장된 단계에 맞춰 지금 쓰는 계통 데이터와 카드 상태를 다시 만든다
app.activate = (id) => {
  const full = app.fullL(id);
  const ph = app.phase(id);
  const L = ph === 'start' ? startLineage(full, app.save.starts[id].si) : full;
  app.lineages.set(id, L);
  const st = linStateFrom(L, app.save.lin[id]);
  // 계통 구조가 바뀌어 새로 생긴 연결 카드(그룹)는 이미 모은 카드에 맞춰 성급을 채운다 (깊은 그룹부터)
  const order = L.groups.map((g, gi) => gi).filter((gi) => gi > 0).sort((a, b) => L.groups[b].depth - L.groups[a].depth);
  for (const gi of order) {
    const cc = L.groups[gi].conn;
    const t = connTarget(L, st, gi);
    if (t > st.stars[cc]) { st.stars[cc] = t; st.shards[cc] = 0; }
  }
  app.states.set(id, st);
};
app.chooseStart = (id, si) => {
  app.save.starts[id] = { si, full: false };
  app.activate(id);
  app.persist();
};
// 시작 계통 컴플리트 → 전체로 넓힌다. 뽑기 결과·처리 화면이 끝날 때까지는 시작 계통 데이터를 그대로 쓴다
app.pendingExpand = new Set();
app.markExpand = (id) => {
  app.save.starts[id] = { ...app.save.starts[id], full: true };
  app.pendingExpand.add(id);
  app.persist();
};
app.applyExpand = () => {
  for (const id of app.pendingExpand) app.activate(id);
  app.pendingExpand.clear();
};
// 뽑기 결과를 저장에 반영 (티켓, 시작 계통 컴플리트)
app.applyRewards = (id, res) => {
  const r = res.rewards;
  app.save.tickets.pieces += r.pieces;
  app.save.tickets.gold += r.gold;
  app.save.tickets.silver += r.silver;
  if (r.completeKind === 'start') app.markExpand(id);
};
app.st = (id) => app.states.get(id);
app.openedIds = () => app.save.opened.filter((id) => app.lineages.has(id));
app.lockedIds = () => app.order.filter((id) => !app.save.opened.includes(id));

// ---------------------------------------------------------------- 화면 전환
let current = null;
app.go = (name, params = {}) => {
  if (current && current.destroy) current.destroy();
  if (name !== 'result' && name !== 'process') app.applyExpand();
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
    app.fullLineages.set(L.id, L);
    app.order.push(L.id);
    // v0.12 이전 저장: 카드를 이미 모은 큰 계통은 전체 단계로 둔다
    const saved = app.save.lin[L.id];
    if (L.starts && L.starts.length && !app.save.starts[L.id] && saved && saved.cards && Object.keys(saved.cards).length) {
      app.save.starts[L.id] = { si: -1, full: true };
    }
    app.activate(L.id);
  }
  // 개발용 대형 시험 계통 (설정에서 켰을 때만)
  if (app.save.dev.bigTest && app.lineages.has('livestock')) {
    const L = prepareLineage(makeBigTest(app.fullL('livestock')));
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

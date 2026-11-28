// 저장: 브라우저 localStorage에 JSON으로 둔다.
// 카드 상태는 카드 키(영문명 기반)로 저장해 데이터 순서가 바뀌어도 이어진다.
import { newCoin } from './coins.js';
import { START_LINEAGE } from './rules.js';
import { newLinState } from './game.js';

export const SAVE_KEY = 'endless-gacha.save';
export const SAVE_VERSION = 1;

export function defaultSort() { return { by: 'order', dir: 'asc' }; }

export function newSave(nowMs) {
  return {
    v: SAVE_VERSION,
    created: nowMs,
    coin: newCoin(nowMs),
    opened: [START_LINEAGE],
    tickets: { gold: 0, silver: 0, pieces: 0 },
    lin: {},
    starts: {}, // v0.12: 큰 계통의 시작 계통 { id: { si: 고른 시작 계통 번호, full: 전체로 넓어졌는지 } }
    sort: { pull: defaultSort(), book: defaultSort() },
    selected: START_LINEAGE,
    dev: { discovery: null, palette: 256, hideSmallEn: false, sound: true, procView: 'tree', bigTest: false },
    stats: { pulls: 0 },
    procSpeed: 1, // 뽑기 후 처리 배속 (1·2·3), 모든 계통 공통
    procAuto: false, // 뽑기 후 처리 자동 진행(▶) 여부, 모든 계통 공통
    procSplit: 1, // v0.8: 뽑기 후 처리 화면 분할(1·2·4), 모든 계통 공통
    audio: { bgm: true, bgmVol: 0.7, sfx: true, sfxVol: 1, theme: 'classic' }, // v0.10: 소리 설정 (음량 0~1), v0.11: 배경 음악 테마
  };
}

// 저장 객체의 lin[id] ⇄ 실행용 상태(타입 배열)
export function linStateFrom(L, saved) {
  const st = newLinState(L);
  if (!saved) return st;
  st.dia = saved.dia || 0;
  for (const [k, v] of Object.entries(saved.cards || {})) {
    const ci = L.keyIndex.get(k);
    if (ci === undefined) continue;
    st.stars[ci] = Math.max(0, Math.min(5, v[0] | 0));
    st.shards[ci] = Math.max(0, v[1] | 0);
  }
  return st;
}

export function linStateTo(L, st) {
  const cards = {};
  for (let ci = 0; ci < L.cards.length; ci++) {
    if (st.stars[ci] > 0) cards[L.cards[ci].k] = st.shards[ci] ? [st.stars[ci], st.shards[ci]] : [st.stars[ci]];
  }
  return { dia: st.dia, cards };
}

export function loadSave(storage, nowMs) {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return newSave(nowMs);
    const s = JSON.parse(raw);
    if (!s || s.v !== SAVE_VERSION) return newSave(nowMs);
    const d = newSave(nowMs);
    // v0.10 이전 저장: 개발 도구의 효과음 켜기를 소리 설정으로 옮긴다
    const audio = { ...d.audio, ...(s.audio || (s.dev && s.dev.sound === false ? { sfx: false } : {})) };
    return {
      ...d, ...s,
      tickets: { ...d.tickets, ...s.tickets },
      sort: { pull: { ...d.sort.pull, ...(s.sort || {}).pull }, book: { ...d.sort.book, ...(s.sort || {}).book } },
      dev: { ...d.dev, ...s.dev },
      stats: { ...d.stats, ...s.stats },
      starts: { ...(s.starts || {}) },
      audio,
    };
  } catch (e) {
    return newSave(nowMs);
  }
}

export function writeSave(storage, save) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return true; } catch (e) { return false; }
}

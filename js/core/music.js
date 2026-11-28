// 배경음악 악보 (v0.10, 테마는 v0.11)
// v0.11부터 테마 6개: 이 파일의 원래 곡(classic, 'First Pull')과 js/core/themes.js의 다섯 곡.
// 테마마다 화면별 4곡이 있고, 설정에서 테마를 고르면 모든 화면의 곡이 바뀐다.
// 아래는 원래 곡(classic): 네 곡이 같은 16마디 멜로디를 쓴다. 곡마다 빠르기와 함께 연주하는 파트만 다르다.
//   title: 시작·설정·CREDIT(이후 업적) — 멜로디 + 화음
//   pull : 뽑기 화면 — title + 베이스, 빠르게
//   draw : 뽑기 연출(결과·결과 요약·뽑기 후 처리) — pull + 드럼 (빠르기는 pull과 같아 끊김 없이 이어진다)
//   book : 도감 — 느리게, 오르골 같은 멜로디 + 펼친 화음 + 낮은 베이스
// 이 파일은 소리를 내지 않는다. 마디마다 어떤 음을 낼지(이벤트)만 만든다. 소리는 js/audio/에서.

export const STEPS_PER_BAR = 16; // 16분음표 단위
export const BARS = 16;
export const KEY = 2; // C로 적고 D장조로 연주 (반음 수)

import { PC, midi } from './notes.js';
import { SCORES, scoreBarEvents, trackSpec } from './themes.js';
export { midi };

// 멜로디: 마디마다 [음, 길이(8분음표 수)]. 'r'은 쉼표. 한 마디 합은 8.
export const MELODY = [
  [['E5', 2], ['G5', 1], ['B5', 1], ['C6', 2], ['G5', 2]],             // 1  C
  [['A5', 2], ['G5', 1], ['F5', 1], ['D5', 4]],                        // 2  G
  [['E5', 2], ['A5', 1], ['B5', 1], ['C6', 2], ['A5', 2]],             // 3  Am
  [['G5', 2], ['F5', 1], ['E5', 1], ['F5', 3], ['r', 1]],              // 4  F
  [['E5', 2], ['G5', 1], ['B5', 1], ['C6', 2], ['G5', 2]],             // 5  C
  [['B5', 2], ['A5', 1], ['B5', 1], ['D6', 4]],                        // 6  G
  [['C6', 2], ['A5', 1], ['F5', 1], ['A5', 2], ['G5', 2]],             // 7  F
  [['G5', 2], ['F5', 1], ['E5', 1], ['D5', 4]],                        // 8  G7
  [['A5', 3], ['G5', 1], ['E5', 2], ['C5', 2]],                        // 9  Am
  [['F5', 3], ['E5', 1], ['F5', 2], ['A5', 2]],                        // 10 F
  [['G5', 3], ['F5', 1], ['E5', 2], ['C5', 2]],                        // 11 C
  [['D5', 2], ['E5', 1], ['F5', 1], ['G5', 2], ['B5', 2]],             // 12 G
  [['C6', 3], ['A5', 1], ['F5', 2], ['A5', 2]],                        // 13 F
  [['B5', 3], ['A5', 1], ['G5', 2], ['D5', 2]],                        // 14 G
  [['G5', 2], ['E5', 2], ['A5', 2], ['C6', 2]],                        // 15 Em | Am
  [['D6', 2], ['C6', 1], ['A5', 1], ['B5', 2], ['G5', 2]],             // 16 Dm | G7
];

// 화음: 마디마다 [[근음, 종류, 길이(16분음표)], ...]
const Q = { maj: [0, 4, 7], min: [0, 3, 7], dom7: [0, 4, 7, 10] };
export const CHORDS = [
  [['C', 'maj', 16]], [['G', 'maj', 16]], [['A', 'min', 16]], [['F', 'maj', 16]],
  [['C', 'maj', 16]], [['G', 'maj', 16]], [['F', 'maj', 16]], [['G', 'dom7', 16]],
  [['A', 'min', 16]], [['F', 'maj', 16]], [['C', 'maj', 16]], [['G', 'maj', 16]],
  [['F', 'maj', 16]], [['G', 'maj', 16]], [['E', 'min', 8], ['A', 'min', 8]], [['D', 'min', 8], ['G', 'dom7', 8]],
];

// 곡 설정. layers: 연주하는 파트. 같은 이름의 파트는 곡을 바꿔도 이어서 연주된다.
export const TRACKS = {
  title: { bpm: 92, layers: ['lead', 'pad'], harmony: true },
  pull: { bpm: 120, layers: ['lead', 'pad', 'bass'], harmony: true },
  draw: { bpm: 120, layers: ['lead', 'pad', 'bass', 'drums'], harmony: true },
  book: { bpm: 68, layers: ['bell', 'arp', 'sub'], harmony: false },
};
export const TRACK_NAMES = Object.keys(TRACKS);

// 화면 → 곡
export const SCREEN_TRACK = {
  start: 'title', settings: 'title', credit: 'title', achievements: 'title',
  pull: 'pull', result: 'draw', process: 'draw', book: 'book',
};

// ------------------------------------------------------------ 계산해 두는 값
function chordTones(root, q) { return Q[q].map((x) => (PC[root] + x) % 12); }

// 화음을 낮은 음역(E3~E4, C 기준 52~64)에서 앞 화음과 가장 가깝게 쌓는다 (3음, 7화음은 5음을 뺀다)
function voicings(pcs) {
  const tones = pcs.length === 4 ? [pcs[0], pcs[1], pcs[3]] : pcs;
  const out = [];
  for (let base = 48; base <= 64; base++) {
    if (!tones.includes(base % 12)) continue;
    const v = [base];
    for (let k = 1; k < 3; k++) {
      let x = v[k - 1] + 1;
      while (!tones.includes(x % 12) || v.some((y) => y % 12 === x % 12)) x++;
      v.push(x);
    }
    if (v[0] >= 50 && v[2] <= 66) out.push(v);
  }
  return out;
}
function nearest(prev, opts) {
  let best = opts[0], bd = Infinity;
  for (const v of opts) {
    const d = prev ? v.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0) : Math.abs(v[0] - 55);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

// 마디별 화음 조각: { at, len, root(MIDI, C2 근처), pcs, voicing }
export const HARMONY = (() => {
  const out = [];
  let prev = null;
  // 두 바퀴 돌려 마지막 마디 → 첫 마디 연결까지 맞춘다
  for (let pass = 0; pass < 2; pass++) {
    const bars = [];
    for (const bar of CHORDS) {
      let at = 0;
      const segs = [];
      for (const [r, q, len] of bar) {
        const pcs = chordTones(r, q);
        const v = nearest(prev, voicings(pcs));
        prev = v;
        segs.push({ at, len, root: 36 + PC[r], pcs, voicing: v });
        at += len;
      }
      bars.push(segs);
    }
    if (pass === 1) out.push(...bars);
  }
  return out;
})();

// 멜로디를 16분음표 이벤트로: { at, len, note }
export const MELODY_EVENTS = MELODY.map((bar) => {
  let at = 0;
  const ev = [];
  for (const [nm, d] of bar) {
    const len = d * 2;
    if (nm !== 'r') ev.push({ at, len, note: midi(nm) });
    at += len;
  }
  return ev;
});

function chordAt(bar, step) {
  const segs = HARMONY[bar];
  return segs.find((s) => step >= s.at && step < s.at + s.len) || segs[segs.length - 1];
}

// 멜로디 아래에서 어울리는 화음 음 (단3도 이상 아래 가운데 가장 높은 화음 구성음)
export function harmonyNote(note, pcs) {
  for (let x = note - 3; x > note - 10; x--) if (pcs.includes(((x % 12) + 12) % 12)) return x;
  return null;
}

// ------------------------------------------------------------ 이벤트 만들기
// bar: 0~15, pass: 몇 번째 반복인지(0부터). 돌려주는 이벤트의 note는 MIDI(조옮김 포함), at·len은 16분음표.
// part: 파트 이름(재생기가 악기를 고른다), vel: 0~1
export function barEvents(trackName, bar, pass = 0) {
  const T = TRACKS[trackName];
  const ev = [];
  const has = (p) => T.layers.includes(p);
  const mel = MELODY_EVENTS[bar];
  const strong = (at) => (at % 8 === 0 ? 1 : at % 4 === 0 ? 0.9 : 0.8);

  if (has('lead')) {
    for (const m of mel) ev.push({ part: 'lead', at: m.at, len: m.len, note: m.note - 12 + KEY, vel: strong(m.at) });
    // 두 번째 반복마다 멜로디 아래에 화음 음을 하나 더한다
    if (T.harmony && pass % 2 === 1) {
      for (const m of mel) {
        const hn = harmonyNote(m.note, chordAt(bar, m.at).pcs);
        if (hn !== null) ev.push({ part: 'lead2', at: m.at, len: m.len, note: hn - 12 + KEY, vel: strong(m.at) * 0.8 });
      }
    }
  }
  if (has('bell')) {
    for (const m of mel) ev.push({ part: 'bell', at: m.at, len: m.len, note: m.note + KEY, vel: strong(m.at) });
  }
  for (const seg of HARMONY[bar]) {
    const v = seg.voicing.map((x) => x + KEY);
    if (has('pad')) {
      // 반 마디마다 다시 울려 화음이 흐려지지 않게 한다
      for (let s = seg.at; s < seg.at + seg.len; s += 8) {
        for (const x of v) ev.push({ part: 'pad', at: s, len: Math.min(8, seg.at + seg.len - s), note: x, vel: s % 16 === 0 ? 1 : 0.85 });
      }
    }
    if (has('arp')) {
      // 펼친 화음: 8분음표로 아래-가운데-위-가운데, 위는 한 옥타브 올린 근음
      const seq = [v[0], v[1], v[2], v[1] + 12, v[2], v[1]];
      for (let s = seg.at, i = 0; s < seg.at + seg.len; s += 2, i++) {
        ev.push({ part: 'arp', at: s, len: 6, note: seq[i % seq.length], vel: i % 4 === 0 ? 0.9 : 0.7 });
      }
    }
    const root = seg.root + KEY;
    if (has('bass')) {
      // 근음 - 옥타브 위 - 5도 - 옥타브 위 (8분음표)
      const pat = [0, 12, 7, 12];
      for (let s = seg.at, i = 0; s < seg.at + seg.len; s += 2, i++) {
        ev.push({ part: 'bass', at: s, len: 2, note: root + pat[i % 4], vel: i % 4 === 0 ? 1 : 0.75 });
      }
    }
    if (has('sub')) ev.push({ part: 'sub', at: seg.at, len: seg.len, note: root + 12, vel: 1 });
  }
  if (has('drums')) ev.push(...drumBar(bar, pass));
  ev.sort((a, b) => a.at - b.at);
  return ev;
}

// 드럼: note 대신 kind(kick·snare·hat·open·crash)
function drumBar(bar, pass) {
  const ev = [];
  const d = (kind, at, vel) => ev.push({ part: 'drums', kind, at, len: 1, vel });
  const fill = bar === 7 || bar === 15;
  if (bar === 0 || bar === 8) d('crash', 0, bar === 0 ? 0.9 : 0.6);
  d('kick', 0, 1); d('kick', 8, 0.9); d('kick', 10, 0.65);
  if (pass % 2 === 1 && bar % 2 === 1) d('kick', 14, 0.5);
  d('snare', 4, 0.9);
  if (fill) {
    [[12, 0.55], [13, 0.62], [14, 0.75], [15, 0.9]].forEach(([s, v]) => d('snare', s, v));
  } else {
    d('snare', 12, 0.9);
  }
  for (let s = 0; s < 16; s += 2) {
    if (fill && s >= 12) continue;
    if (s === 14 && bar % 4 === 3) { d('open', s, 0.55); continue; }
    d('hat', s, s % 4 === 2 ? 0.7 : 0.45);
    if (pass % 2 === 1 && s % 4 === 2) d('hat', s + 1, 0.3);
  }
  return ev;
}

// ------------------------------------------------------------ 테마 (v0.11)
export const DEFAULT_THEME = 'classic';
export const THEMES = [
  { id: 'classic', title: 'First Pull' },
  ...SCORES.map((S) => ({ id: S.id, title: S.name })),
];
export const THEME_IDS = THEMES.map((t) => t.id);
const scoreOf = (id) => SCORES.find((S) => S.id === id);

// 테마의 곡 설정: { bpm, steps(마디당 16분음표), swing(0~1), parts(소리 나는 파트) }
export function themeTrack(theme, track) {
  const S = scoreOf(theme);
  if (!S) {
    const T = TRACKS[track];
    const parts = [...T.layers];
    if (T.layers.includes('lead')) parts.push('lead2');
    return { bpm: T.bpm, steps: STEPS_PER_BAR, swing: 0, parts };
  }
  const T = trackSpec(S, track);
  const parts = ['lead', 'harm'];
  if (T.dbl) parts.push('dbl');
  if (T.bass) parts.push('bass');
  if (T.drums) parts.push('drums');
  return { bpm: T.bpm, steps: S.steps, swing: S.swing || 0, parts };
}

export function themeBarEvents(theme, track, bar, pass = 0) {
  const S = scoreOf(theme);
  return S ? scoreBarEvents(S, track, bar, pass) : barEvents(track, bar, pass);
}
export const themeOk = (id) => THEME_IDS.includes(id);

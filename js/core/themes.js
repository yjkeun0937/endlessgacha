// 배경음악 테마 (v0.11): 뽑기 화면 후보 5곡을 바탕으로 화면별 4곡을 만든다.
// 규칙은 v0.10 원래 곡과 같다.
//   title(시작): 뽑기 곡을 느리게, 베이스 없이 멜로디 + 화음
//   pull (뽑기): 후보 곡 그대로 (멜로디 + 화음 + 베이스)
//   draw (연출): 뽑기 곡 + 드럼 (빠르기 같음)
//   book (도감): 더 느리게, 부드러운 소리와 잔잔한 반주
// 멜로디는 마디마다 '음이름/길이'(16분음표 수), 화음은 마디마다 이름(둘이면 반씩).
// 소리는 내지 않는다. 이벤트의 inst는 js/audio/presets.js의 악기 이름이다.
import { midi, chord } from './notes.js';

export const SCORES = [
  {
    id: 'swing', name: 'Lucky Lounge', steps: 16, swing: 0.9,
    chords: ['Fmaj7', 'D7', 'Gm7', 'C7', 'Am7 D7', 'Gm7 C7', 'Fmaj7', 'C7',
      'Bbmaj7', 'Bbm7 Eb7', 'Am7', 'D7', 'Gm7', 'C7', 'F6 D7', 'Gm7 C7'],
    melody: [
      'A4/2 C5/2 E5/6 D5/2 C5/2 A4/2', 'F#4/2 A4/2 C5/4 B4/2 A4/2 F#4/4', 'G4/2 Bb4/2 D5/4 F5/4 E5/2 D5/2', 'C5/4 r/2 Bb4/2 G4/6 r/2',
      'A4/2 C5/2 E5/2 G5/2 F#5/4 E5/2 D5/2', 'F5/4 D5/2 Bb4/2 A4/2 Bb4/2 C5/2 E5/2', 'F5/8 r/2 E5/2 F5/2 A5/2', 'G5/4 E5/2 C5/2 Bb4/4 r/4',
      'D5/2 F5/2 A5/6 G5/2 F5/2 D5/2', 'Db5/2 F5/2 Ab5/4 G5/4 F5/2 Db5/2', 'C5/4 E5/2 G5/2 E5/4 C5/4', 'D5/2 F#5/2 A5/2 C6/2 B5/4 A5/4',
      'Bb5/6 A5/2 G5/2 F5/2 D5/4', 'E5/2 G5/2 Bb5/4 A5/2 G5/2 E5/4', 'F5/6 D5/2 F#5/4 A5/4', 'G5/2 F5/2 D5/2 Bb4/2 C5/4 r/4',
    ],
    pull: {
      bpm: 132, lead: { oct: 0, inst: 'clar' },
      harm: { style: 'comp', inst: 'ep', voicing: 'shell', range: [53, 69] },
      bass: { style: 'walk', inst: 'upright' },
    },
    title: { bpm: 108 },
    draw: { drums: 'swing' },
    book: {
      bpm: 84, lead: { oct: 0, inst: 'vibe' },
      harm: { style: 'pad', inst: 'softpad', voicing: 'triad', range: [53, 67] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    rev: { title: 0.24, pull: 0.22, draw: 0.2, book: 0.36 }, echo: { title: 0.1, pull: 0.08, draw: 0.07, book: 0.16 },
  },
  {
    id: 'parade', name: 'Confetti Parade', steps: 16, swing: 0,
    chords: ['G', 'G', 'D7', 'G', 'G', 'C', 'D7', 'G', 'C', 'G', 'A7', 'D7', 'G', 'C', 'G D7', 'G'],
    melody: [
      'D5/2 B4/2 D5/2 G5/4 F#5/2 G5/2 A5/2', 'B5/4 A5/2 G5/2 D5/4 r/4', 'C5/2 A4/2 C5/2 F#5/4 E5/2 F#5/2 A5/2', 'B5/4 A5/2 F#5/2 G5/4 r/4',
      'D5/2 B4/2 D5/2 G5/4 F#5/2 G5/2 A5/2', 'E6/4 D6/2 C6/2 G5/4 E5/4', 'F#5/2 G5/2 A5/2 C6/2 C6/2 A5/2 F#5/4', 'G5/4 D5/4 G4/4 r/4',
      'E5/2 E5/2 G5/2 E5/2 C6/4 G5/4', 'D5/2 D5/2 G5/2 D5/2 B5/4 G5/4', 'C#5/2 E5/2 G5/2 A5/2 C#6/4 A5/4', 'D6/4 C6/2 A5/2 F#5/4 D5/4',
      'D5/2 B4/2 D5/2 G5/4 F#5/2 G5/2 A5/2', 'G5/4 E6/2 D6/2 C6/2 B5/2 A5/4', 'B5/2 G5/2 D5/4 F#5/2 A5/2 C6/4', 'B5/2 G5/2 D5/2 B4/2 G4/4 r/4',
    ],
    pull: {
      bpm: 144, lead: { oct: -12, inst: 'calliope' }, dbl: { oct: 0, inst: 'calliope', g: 0.5 },
      harm: { style: 'oompah', inst: 'stab', voicing: 'triad', range: [52, 67] },
      bass: { style: 'oompah', inst: 'tuba' },
    },
    title: { bpm: 116 },
    draw: { drums: 'march' },
    book: {
      bpm: 92, lead: { oct: 0, inst: 'musicbox' },
      harm: { style: 'arp8', inst: 'harp', voicing: 'triad', range: [52, 67] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    rev: { title: 0.2, pull: 0.16, draw: 0.15, book: 0.34 }, echo: { title: 0.06, pull: 0.05, draw: 0.05, book: 0.16 },
  },
  {
    id: 'stars', name: 'Starlit Wish', steps: 16, swing: 0,
    chords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'E', 'F', 'G', 'Em', 'Am', 'Dm', 'G', 'Fmaj7', 'E'],
    melody: [
      'E5/6 D5/2 C5/4 A4/4', 'F5/6 E5/2 C5/4 A4/4', 'G5/6 F5/2 E5/4 C5/4', 'D5/8 G5/4 D5/4',
      'E5/6 D5/2 C5/4 E5/4', 'A5/6 G5/2 F5/4 C5/4', 'F5/4 E5/4 D5/4 A4/4', 'B4/8 G#4/8',
      'C5/2 F5/2 A5/8 G5/4', 'D5/2 G5/2 B5/8 A5/4', 'G5/6 E5/2 B4/8', 'C5/4 E5/4 A5/8',
      'A5/6 G5/2 F5/4 D5/4', 'B5/6 A5/2 G5/4 D5/4', 'E5/6 F5/2 A5/4 C6/4', 'B5/8 G#5/4 E5/4',
    ],
    pull: {
      bpm: 108, lead: { oct: 0, inst: 'glass' },
      harm: { style: 'arp16', inst: 'twinkle', voicing: 'triad', range: [52, 64] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    title: { bpm: 92 },
    draw: { drums: 'soft' },
    book: {
      bpm: 72, lead: { oct: 0, inst: 'musicbox' },
      harm: { style: 'arp8', inst: 'twinkle', voicing: 'triad', range: [52, 64] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    rev: { title: 0.36, pull: 0.34, draw: 0.3, book: 0.42 }, echo: { title: 0.24, pull: 0.24, draw: 0.2, book: 0.26 },
  },
  {
    id: 'adventure', name: "Wanderer's Road", steps: 12, swing: 0,
    chords: ['D', 'G', 'D', 'A', 'D', 'G', 'Em A', 'D', 'C', 'G', 'C', 'A', 'D', 'G', 'Em A', 'D'],
    melody: [
      'D5/4 E5/2 F#5/4 A5/2', 'B5/4 A5/2 G5/6', 'F#5/4 E5/2 D5/4 F#5/2', 'E5/6 A4/6',
      'D5/4 E5/2 F#5/4 A5/2', 'B5/4 D6/2 B5/4 G5/2', 'G5/4 F#5/2 E5/4 C#5/2', 'D5/6 r/4 C5/2',
      'E5/4 D5/2 C5/4 G4/2', 'D5/4 C5/2 B4/4 G4/2', 'E5/4 G5/2 C6/6', 'C#6/4 B5/2 A5/4 E5/2',
      'F#5/4 A5/2 D6/4 A5/2', 'B5/4 G5/2 D5/4 B4/2', 'E5/4 G5/2 E5/2 F#5/2 C#5/2', 'D5/6 r/6',
    ],
    pull: {
      bpm: 108, lead: { oct: 0, inst: 'flute' },
      harm: { style: 'arp68', inst: 'guitar', voicing: 'triad', range: [52, 67] },
      bass: { style: 'six8', inst: 'softbass' },
    },
    title: { bpm: 92 },
    draw: { drums: 'folk' },
    book: {
      bpm: 76, lead: { oct: 0, inst: 'softflute' },
      harm: { style: 'arp68', inst: 'harp', voicing: 'triad', range: [52, 67] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    rev: { title: 0.26, pull: 0.24, draw: 0.22, book: 0.36 }, echo: { title: 0.12, pull: 0.1, draw: 0.08, book: 0.16 },
  },
  {
    id: 'arcade', name: 'Neon Rush', steps: 16, swing: 0,
    chords: ['Em', 'C', 'D', 'B', 'Em', 'C', 'Am', 'B7', 'C', 'D', 'Bm', 'Em', 'Am', 'D', 'C', 'B7'],
    melody: [
      'E5/2 G5/2 B5/4 G5/2 A5/2 F#5/2 G5/2', 'E5/6 G5/2 C6/6 r/2', 'D5/2 F#5/2 A5/4 F#5/2 G5/2 E5/2 F#5/2', 'D#5/8 F#5/4 B5/4',
      'E5/2 G5/2 B5/4 G5/2 A5/2 F#5/2 G5/2', 'G5/2 E5/2 C6/4 G5/2 C6/2 D6/2 E6/2', 'A5/4 G5/2 E5/2 C5/4 E5/4', 'F#5/2 D#5/2 B4/4 F#5/2 A5/2 B5/4',
      'C6/6 B5/2 G5/4 E5/4', 'D6/6 C6/2 A5/4 F#5/4', 'B5/4 F#5/2 D5/2 F#5/2 B5/2 D6/4', 'E6/8 r/2 B5/2 G5/2 E5/2',
      'C6/2 B5/2 A5/2 E5/2 A5/4 C6/4', 'D6/2 C6/2 A5/2 F#5/2 A5/4 D6/4', 'E6/4 D6/2 C6/2 G5/4 E5/4', 'D#6/4 B5/2 A5/2 F#5/4 D#5/4',
    ],
    pull: {
      bpm: 152, lead: { oct: -12, inst: 'hero' },
      harm: { style: 'stab', inst: 'stab', voicing: 'power', range: [40, 55] },
      bass: { style: 'drive', inst: 'drivebass' },
    },
    title: { bpm: 124 },
    draw: { drums: 'rock' },
    book: {
      bpm: 96, lead: { oct: -12, inst: 'softlead' },
      harm: { style: 'arp8', inst: 'twinkle', voicing: 'triad', range: [52, 64] },
      bass: { style: 'sustain', inst: 'softbass' },
    },
    rev: { title: 0.18, pull: 0.14, draw: 0.13, book: 0.34 }, echo: { title: 0.12, pull: 0.1, draw: 0.08, book: 0.2 },
  },
];

// 화면별 곡 설정: { bpm, lead, dbl, harm, bass, drums }
export function trackSpec(S, track) {
  const P = S.pull;
  if (track === 'pull') return { ...P, dbl: P.dbl || null, drums: null };
  if (track === 'draw') return { ...P, dbl: P.dbl || null, drums: S.draw.drums };
  if (track === 'title') {
    // 베이스가 없으므로 근음을 뺀 7화음 쌓기(shell)는 근음을 넣은 쌓기로 바꾼다
    const voicing = P.harm.voicing === 'shell' ? 'triad' : P.harm.voicing;
    return { ...P, bpm: S.title.bpm, dbl: P.dbl || null, harm: { ...P.harm, voicing }, bass: null, drums: null };
  }
  return { bpm: S.book.bpm, lead: S.book.lead, dbl: null, harm: S.book.harm, bass: S.book.bass, drums: null };
}

// ------------------------------------------------------------ 화음 쌓기
function voicingTones(c, mode) {
  const p = c.pcs;
  if (mode === 'power') return [p[0], p[2]];
  if (p.length === 3) return p;
  return mode === 'shell' ? [p[1], p[2], p[3]] : [p[0], p[1], p[3]];
}
function voicings(tones, lo, hi, power) {
  const out = [];
  for (let b = lo; b <= hi; b++) {
    if (power) { if (b % 12 === tones[0]) out.push([b, b + 7, b + 12]); continue; }
    if (!tones.includes(b % 12)) continue;
    const v = [b];
    while (v.length < 3) {
      let x = v[v.length - 1] + 1;
      while (!tones.includes(x % 12) || v.some((y) => y % 12 === x % 12)) x++;
      v.push(x);
    }
    if (v[2] <= hi) out.push(v);
  }
  return out;
}

// 마디 정보: 멜로디, 화음 조각(쌓은 음·베이스 근음 포함)
const cache = new Map();
export function prepare(S, track) {
  const key = `${S.id}/${track}`;
  if (cache.has(key)) return cache.get(key);
  const T = trackSpec(S, track);
  const bars = S.melody.map((txt, i) => {
    const mel = [];
    let at = 0;
    for (const tok of txt.trim().split(/\s+/)) {
      const [nm, d] = tok.split('/');
      const len = Number(d);
      if (nm !== 'r') mel.push({ at, len, note: midi(nm) });
      at += len;
    }
    if (at !== S.steps) throw new Error(`${S.id} ${i + 1}마디 멜로디 길이 ${at}`);
    const names = S.chords[i].split(' ');
    const segLen = S.steps / names.length;
    return { mel, segs: names.map((n, k) => ({ ...chord(n), at: k * segLen, len: segLen })) };
  });
  const [lo, hi] = T.harm.range;
  let prev = null;
  for (let pass = 0; pass < 2; pass++) for (const b of bars) for (const s of b.segs) {
    const opts = voicings(voicingTones(s, T.harm.voicing), lo, hi, T.harm.voicing === 'power');
    let best = opts[0], bd = Infinity;
    for (const v of opts) {
      const d = prev ? v.reduce((a, x, k) => a + Math.abs(x - prev[k]), 0) : Math.abs(v[0] - (lo + 4));
      if (d < bd) { bd = d; best = v; }
    }
    s.voicing = best; prev = best;
  }
  let pb = 36;
  for (let pass = 0; pass < 2; pass++) for (const b of bars) for (const s of b.segs) {
    let r = 24 + s.root;
    while (r < 28) r += 12;
    const cand = [r, r + 12, r + 24].filter((x) => x <= 43);
    s.bassRoot = cand.reduce((a, x) => (Math.abs(x - pb) < Math.abs(a - pb) ? x : a), cand[0]);
    pb = s.bassRoot;
  }
  cache.set(key, bars);
  return bars;
}

// ------------------------------------------------------------ 이벤트
// 돌려주는 이벤트: { part, inst, at, len, note, vel } (드럼은 note 대신 kind)
export function scoreBarEvents(S, track, i, pass = 0) {
  const T = trackSpec(S, track);
  const bars = prepare(S, track);
  const B = bars[i], next = bars[(i + 1) % bars.length];
  const ev = [];
  const push = (part, inst, at, len, notes, vel) => { for (const note of notes) ev.push({ part, inst, at, len, note, vel }); };
  const half = S.steps === 12 ? 6 : 8;
  const strong = (at) => (at % half === 0 ? 1 : at % (half / 2) === 0 ? 0.9 : 0.8);
  for (const m of B.mel) {
    push('lead', T.lead.inst, m.at, m.len, [m.note + T.lead.oct], strong(m.at));
    if (T.dbl) push('dbl', T.dbl.inst, m.at, m.len, [m.note + T.dbl.oct], strong(m.at) * (T.dbl.g ?? 1));
  }
  B.segs.forEach((s, k) => {
    const v = s.voicing;
    const ext = [v[0], v[1], v[2], v[0] + 12, v[1] + 12, v[2] + 12];
    const H = (at, len, notes, vel) => push('harm', T.harm.inst, s.at + at, len, notes, vel);
    switch (T.harm.style) {
      case 'comp': // 찰스턴 리듬
        for (let h = 0; h < s.len; h += 8) { H(h, 3, v, 0.9); H(h + 6, 2, v, 0.72); }
        break;
      case 'oompah': // 엇박 '짝'
        for (let x = 2; x < s.len; x += 4) H(x, 1, v, x % 8 === 2 ? 0.9 : 0.8);
        break;
      case 'arp16': {
        const pat = [0, 1, 2, 3, 4, 3, 2, 1];
        for (let x = 0; x < s.len; x++) H(x, 3, [ext[pat[x % 8]]], x % 4 === 0 ? 0.95 : 0.7);
        break;
      }
      case 'arp8': {
        const pat = [0, 1, 2, 3, 2, 1];
        for (let x = 0, n = 0; x < s.len; x += 2, n++) H(x, 5, [ext[pat[n % pat.length]]], n % 4 === 0 ? 0.9 : 0.7);
        break;
      }
      case 'arp68': {
        const pat = [[1, 0.85], [2, 0.65], [3, 0.65]];
        for (let x = 0; x < s.len; x += 2) { const [n, vel] = pat[(x / 2) % 3]; H(x, 4, [ext[n]], vel); }
        break;
      }
      case 'stab': // 3-3-2 엇박
        for (let h = 0; h < s.len; h += 8) { H(h, 2, v, 0.9); H(h + 3, 2, v, 0.7); H(h + 6, 2, v, 0.8); }
        break;
      case 'pad': // 반 마디마다 다시 울리는 받침
        for (let x = 0; x < s.len; x += half) H(x, Math.min(half, s.len - x), v, x === 0 ? 1 : 0.85);
        break;
      default: break;
    }
    if (!T.bass) return;
    const r = s.bassRoot;
    const Bq = (at, len, n, vel) => push('bass', T.bass.inst, s.at + at, len, [n], vel);
    switch (T.bass.style) {
      case 'walk': { // 4분음표로 걷다가 다음 근음에 반음 위·아래에서 다가간다
        const beats = s.len / 4;
        const target = (B.segs[k + 1] || next.segs[0]).bassRoot;
        const tones = [r, r + s.ints[1], r + s.ints[2], r + (s.ints[3] ?? 12)];
        for (let b = 0; b < beats; b++) {
          let n = b === 0 ? r : b === beats - 1 ? target + ((i + k) % 2 ? 1 : -1) : tones[b % 4];
          while (n > 45) n -= 12;
          while (n < 28) n += 12;
          Bq(b * 4, 4, n, b === 0 ? 1 : 0.85);
        }
        break;
      }
      case 'oompah':
        for (let x = 0; x < s.len; x += 4) Bq(x, 2, (x / 4) % 2 ? (r - 5 >= 31 ? r - 5 : r + 7) : r, (x / 4) % 2 ? 0.85 : 1);
        break;
      case 'sustain':
        for (let x = 0; x < s.len; x += half) Bq(x, Math.min(half, s.len - x), (x / half) % 2 ? r + 7 : r, 1);
        break;
      case 'six8':
        Bq(0, 5, r, 1);
        if (s.len >= 12) Bq(6, 5, r + 7, 0.85);
        break;
      case 'drive': {
        const pat = [0, 0, 12, 0];
        for (let x = 0; x < s.len; x += 2) Bq(x, 2, r + pat[(x / 2) % 4], (x / 2) % 4 === 0 ? 1 : 0.8);
        break;
      }
      default: break;
    }
  });
  if (T.drums) ev.push(...drumBar(T.drums, i, pass));
  ev.sort((a, b) => a.at - b.at);
  return ev;
}

// ------------------------------------------------------------ 드럼 (테마마다 다른 리듬)
export const DRUM_KINDS = ['kick', 'snare', 'hat', 'open', 'crash', 'ride', 'brush', 'shaker', 'tamb', 'tom'];
function drumBar(style, bar, pass) {
  const ev = [];
  const d = (kind, at, vel) => ev.push({ part: 'drums', kind, at, len: 1, vel });
  const fill = bar === 7 || bar === 15;
  switch (style) {
    case 'swing': // 라이드 ‘칭 칭-치 칭’, 브러시 스네어, 발로 밟는 하이햇
      for (const [s, v] of [[0, 0.6], [4, 0.55], [6, 0.4], [8, 0.6], [12, 0.55], [14, 0.4]]) d('ride', s, v);
      d('hat', 4, 0.3); d('hat', 12, 0.3);
      d('kick', 0, 0.45); d('kick', 8, 0.32);
      if (fill) { d('brush', 8, 0.35); d('brush', 10, 0.45); d('brush', 12, 0.6); d('brush', 14, 0.75); }
      else { d('brush', 4, 0.5); d('brush', 12, 0.55); if (bar % 2) d('brush', 14, 0.25); }
      break;
    case 'march': // 행진 큰북·작은북
      if (bar % 8 === 0) d('crash', 0, 0.75);
      d('kick', 0, 1); d('kick', 8, 0.85);
      d('snare', 4, 0.8);
      if (bar % 4 === 3) [[12, 0.5], [13, 0.6], [14, 0.72], [15, 0.88]].forEach(([s, v]) => d('snare', s, v));
      else { d('snare', 12, 0.8); if (pass % 2 || bar % 2) { d('snare', 14, 0.35); d('snare', 15, 0.42); } }
      for (let s = 2; s < 16; s += 4) d('hat', s, 0.35);
      break;
    case 'soft': // 반으로 느린 듯한 킥·스네어, 흔드는 셰이커
      if (bar % 8 === 0) d('crash', 0, 0.45);
      d('kick', 0, 0.8); d('kick', 10, 0.55); if (pass % 2 && bar % 2) d('kick', 6, 0.4);
      d('snare', 8, 0.6);
      for (let s = 0; s < 16; s++) d('shaker', s, s % 4 === 2 ? 0.45 : s % 2 ? 0.2 : 0.3);
      if (bar % 4 === 3) d('open', 14, 0.4);
      break;
    case 'folk': // 6/8: 큰북 둘, 탬버린 8분음표, 작은북 하나
      d('kick', 0, 0.9); d('kick', 6, 0.55);
      d('snare', 6, 0.5);
      for (let s = 0; s < 12; s += 2) d('tamb', s, s % 6 === 0 ? 0.6 : 0.35);
      if (fill) { d('tom', 8, 0.6); d('tom', 10, 0.75); }
      if (bar % 8 === 0) d('crash', 0, 0.5);
      break;
    case 'rock': // 몰아치는 8비트
      if (bar % 8 === 0) d('crash', 0, 0.85);
      d('kick', 0, 1); d('kick', 6, 0.7); d('kick', 8, 0.9); if (pass % 2) d('kick', 11, 0.55);
      d('snare', 4, 0.95);
      if (fill) { d('snare', 12, 0.6); d('snare', 13, 0.65); d('tom', 14, 0.8); d('tom', 15, 0.9); }
      else d('snare', 12, 0.95);
      for (let s = 0; s < 16; s += 2) {
        if (fill && s >= 12) continue;
        if (s === 14 && bar % 2 === 1) { d('open', s, 0.55); continue; }
        d('hat', s, s % 4 === 2 ? 0.7 : 0.5);
      }
      break;
    default: break;
  }
  return ev;
}

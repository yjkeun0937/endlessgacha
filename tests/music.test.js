import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MELODY, MELODY_EVENTS, CHORDS, HARMONY, TRACKS, TRACK_NAMES, SCREEN_TRACK, BARS, STEPS_PER_BAR, KEY,
  barEvents, harmonyNote, midi,
} from '../js/core/music.js';
import { newSave, loadSave, SAVE_KEY } from '../js/core/save.js';

test('악보: 멜로디와 화음은 16마디, 마디마다 16분음표 16개', () => {
  assert.equal(MELODY.length, BARS);
  assert.equal(CHORDS.length, BARS);
  MELODY.forEach((bar, i) => assert.equal(bar.reduce((s, [, d]) => s + d * 2, 0), STEPS_PER_BAR, `멜로디 ${i + 1}마디`));
  CHORDS.forEach((bar, i) => assert.equal(bar.reduce((s, c) => s + c[2], 0), STEPS_PER_BAR, `화음 ${i + 1}마디`));
  assert.equal(midi('C4'), 60);
  assert.equal(midi('A4'), 69);
});

test('악보: 강박(마디 첫 박·셋째 박)의 멜로디 음은 그때 화음의 구성음이거나 바로 풀리는 꾸밈음이다', () => {
  const allowed = new Set(['2:0', '4:0']); // 2마디 A(9도), 4마디 G(9도) — 다음 음에서 화음 음으로 내려감
  MELODY_EVENTS.forEach((ev, b) => {
    for (const m of ev) {
      if (m.at % 8 !== 0) continue;
      const seg = HARMONY[b].find((s) => m.at >= s.at && m.at < s.at + s.len);
      if (allowed.has(`${b + 1}:${m.at}`)) continue;
      assert.ok(seg.pcs.includes(m.note % 12), `${b + 1}마디 ${m.at}: ${m.note}`);
    }
  });
});

test('악보: 화음 받침은 E3~F#4 안에서 이어지고 앞 화음과 크게 벌어지지 않는다', () => {
  let prev = null;
  for (const bar of HARMONY) for (const seg of bar) {
    assert.equal(seg.voicing.length, 3);
    seg.voicing.forEach((x) => { assert.ok(x >= 50 && x <= 66); assert.ok(seg.pcs.includes(x % 12)); });
    if (prev) assert.ok(seg.voicing.reduce((s, x, i) => s + Math.abs(x - prev[i]), 0) <= 9);
    prev = seg.voicing;
  }
});

test('악보: 멜로디 아래 화음 음은 화음 구성음이고 멜로디보다 단3도 이상 낮다', () => {
  for (let b = 0; b < BARS; b++) for (const m of MELODY_EVENTS[b]) {
    const seg = HARMONY[b].find((s) => m.at >= s.at && m.at < s.at + s.len);
    const x = harmonyNote(m.note, seg.pcs);
    assert.ok(x !== null);
    assert.ok(m.note - x >= 3);
    assert.ok(seg.pcs.includes(x % 12));
  }
});

test('곡: 네 곡이 같은 멜로디를 쓰고, 뽑기 = 시작 + 베이스, 연출 = 뽑기 + 드럼', () => {
  const mel = (tr, b) => barEvents(tr, b, 0).filter((e) => e.part === 'lead' || e.part === 'bell')
    .map((e) => `${e.at}/${e.len}/${(e.note - KEY) % 12}`).join(' ');
  for (let b = 0; b < BARS; b++) {
    const t = mel('title', b);
    assert.equal(mel('pull', b), t);
    assert.equal(mel('draw', b), t);
    assert.equal(mel('book', b), t);
  }
  assert.deepEqual(TRACKS.pull.layers, [...TRACKS.title.layers, 'bass']);
  assert.deepEqual(TRACKS.draw.layers, [...TRACKS.pull.layers, 'drums']);
  assert.ok(TRACKS.pull.bpm > TRACKS.title.bpm);
  assert.equal(TRACKS.draw.bpm, TRACKS.pull.bpm);
  assert.ok(TRACKS.book.bpm < TRACKS.title.bpm);
  const parts = (tr) => new Set(barEvents(tr, 0, 1).map((e) => e.part));
  assert.ok(parts('title').has('lead2') && !parts('title').has('bass'));
  assert.ok(parts('pull').has('bass') && !parts('pull').has('drums'));
  assert.ok(parts('draw').has('drums'));
});

test('곡: 모든 이벤트가 마디 안에서 시작하고 길이가 있다', () => {
  for (const tr of TRACK_NAMES) for (let pass = 0; pass < 2; pass++) for (let b = 0; b < BARS; b++) {
    for (const e of barEvents(tr, b, pass)) {
      assert.ok(e.at >= 0 && e.at < STEPS_PER_BAR && e.len > 0 && e.vel > 0 && e.vel <= 1, `${tr} ${b} ${JSON.stringify(e)}`);
      if (e.part === 'drums') assert.ok(['kick', 'snare', 'hat', 'open', 'crash'].includes(e.kind));
      else assert.ok(e.note >= 30 && e.note <= 100);
    }
  }
});

test('화면 → 곡: 게임의 모든 화면에 곡이 정해져 있다', () => {
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  const names = [...main.matchAll(/^\s+(\w+): \w+Screen/gm)].map((m) => m[1]);
  const inline = /const SCREENS = \{([^}]*)\}/.exec(main)[1].match(/(\w+): \w+Screen/g).map((x) => x.split(':')[0]);
  for (const n of new Set([...names, ...inline])) assert.ok(SCREEN_TRACK[n], n);
  assert.equal(SCREEN_TRACK.start, 'title');
  assert.equal(SCREEN_TRACK.settings, 'title');
  assert.equal(SCREEN_TRACK.pull, 'pull');
  assert.equal(SCREEN_TRACK.result, 'draw');
  assert.equal(SCREEN_TRACK.process, 'draw');
  assert.equal(SCREEN_TRACK.book, 'book');
});

test('저장: 소리 설정 기본값과 v0.9 이전 저장의 효과음 끄기 옮기기', () => {
  assert.deepEqual(newSave(0).audio, { bgm: true, bgmVol: 0.7, sfx: true, sfxVol: 1 });
  const mem = (obj) => ({ getItem: (k) => (k === SAVE_KEY ? JSON.stringify(obj) : null) });
  const old = newSave(0); delete old.audio; old.dev.sound = false;
  assert.equal(loadSave(mem(old), 0).audio.sfx, false);
  assert.equal(loadSave(mem(old), 0).audio.bgm, true);
  const cur = newSave(0); cur.audio.bgmVol = 0.3;
  assert.equal(loadSave(mem(cur), 0).audio.bgmVol, 0.3);
});

// 실제 소리 엔진: node-web-audio-api가 있을 때만 (npm i --no-save node-web-audio-api)
let WA = null;
try { WA = await import('node-web-audio-api'); } catch (e) { WA = null; }
test('소리 엔진: 곡을 바꿔 가며 연주해도 넘치지 않고 소리가 난다', { skip: !WA && 'node-web-audio-api 없음' }, async () => {
  const { Sequencer } = await import('../js/audio/sequencer.js');
  const { buildChain } = await import('../js/audio/chain.js');
  const SR = 22050, sec = 26;
  const ctx = new WA.OfflineAudioContext(2, SR * sec, SR);
  const chain = buildChain(ctx);
  const seq = new Sequencer(ctx, chain.bgm, { seed: 1 });
  seq.start('title', 0.05, 0.2);
  const plan = [['title', 5], ['pull', 5], ['draw', 6], ['pull', 3], ['book', 5]];
  let t = 0.05;
  for (const [tr, s] of plan) { seq.setTrack(tr); for (let u = t; u < t + s; u += 0.5) seq.pump(u, u + 0.5); t += s; }
  const pos = seq.position();
  assert.equal(pos.track, 'book');
  const buf = await ctx.startRendering();
  const d = buf.getChannelData(0);
  let peak = 0, sum = 0;
  for (const x of d) { peak = Math.max(peak, Math.abs(x)); sum += x * x; }
  assert.ok(peak < 0.95, `peak ${peak}`);
  assert.ok(Math.sqrt(sum / d.length) > 0.02);
});

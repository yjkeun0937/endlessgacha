// 배경음악 재생기 (v0.10, 테마는 v0.11): 악보 이벤트를 시각에 맞춰 악기에 넘긴다.
// 시계와 상관없이 pump(now, until)로 'until 전까지의 음'을 예약한다.
//  - 게임: 25ms마다 pump(현재 시각, 현재 시각 + 0.2초)  (js/audio/bgm.js)
//  - 미리 듣기·음량 보정: OfflineAudioContext에 한 번에 예약 (tools/render_bgm.mjs, tools/calibrate_bgm.mjs)
// 곡 바꾸기는 다음 박 경계에서 한다(4/4는 4분음표, 6/8은 점4분음표). 빠르기가 같으면(뽑기 ↔ 연출) 다른 파트는 그대로 이어지고 드럼만 들어오거나 빠진다.
// 테마는 재생기를 새로 만들어 바꾼다(js/audio/bgm.js).
import { BARS, themeTrack, themeBarEvents, DEFAULT_THEME } from '../core/music.js';
import { SCORES } from '../core/themes.js';
import { INSTRUMENTS, impulse } from './instruments.js';
import { synthVoice } from './synth.js';
import { PRESETS } from './presets.js';
import { AUTO_MIX } from './mixtable.js';

// 원래 곡(classic)의 파트 음량과 효과(잔향 rev, 메아리 echo). v0.10에서 맞춘 값.
export const MIX = {
  title: { lead: 1.0, lead2: 0.55, pad: 0.7, rev: 0.26, echo: 0.16 },
  pull: { lead: 0.95, lead2: 0.5, pad: 0.62, bass: 0.36, rev: 0.2, echo: 0.13 },
  draw: { lead: 0.95, lead2: 0.5, pad: 0.6, bass: 0.36, drums: 0.7, rev: 0.17, echo: 0.11 },
  book: { bell: 0.5, arp: 0.7, sub: 0.25, rev: 0.4, echo: 0.2 },
};

// 테마의 곡별 음량: 파트 음량은 tools/calibrate_bgm.mjs가 맞춘 표(mixtable.js), 잔향·메아리는 악보 값
export function mixFor(theme, track) {
  const S = SCORES.find((x) => x.id === theme);
  if (!S) return MIX[track];
  return { ...(AUTO_MIX[theme]?.[track] || {}), rev: S.rev[track], echo: S.echo[track] };
}

const ALL_PARTS = ['lead', 'lead2', 'dbl', 'pad', 'harm', 'bass', 'bell', 'arp', 'sub', 'drums'];
const REV_PART = { drums: 0.25, bass: 0.3, sub: 0.2 }; // 잔향을 덜 보내는 파트
const ECHO_PARTS = ['lead', 'bell', 'dbl'];
const SUSTAIN_PARTS = ['pad', 'sub', 'harm', 'bass']; // 빠르기가 바뀔 때 길게 남은 음(6스텝 이상)을 다시 울리는 파트

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Sequencer {
  // solo: 이 파트만 소리 낸다, unity: 파트 음량을 모두 1로 (음량 보정용)
  constructor(ctx, out, { seed = 1, theme = DEFAULT_THEME, solo = null, unity = false } = {}) {
    this.ctx = ctx;
    this.theme = theme;
    this.solo = solo;
    this.unity = unity;
    this.rand = rng(seed);
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(out);
    // 잔향
    this.rev = ctx.createConvolver();
    this.rev.buffer = impulse(ctx);
    this.rev.connect(this.master);
    // 메아리 (되먹임에 저역 통과)
    this.delay = ctx.createDelay(2);
    this.fb = ctx.createGain(); this.fb.gain.value = 0.28;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2200;
    this.echoIn = ctx.createGain();
    this.echoOut = ctx.createGain(); this.echoOut.gain.value = 1;
    this.echoIn.connect(this.delay);
    this.delay.connect(dl).connect(this.fb).connect(this.delay);
    dl.connect(this.echoOut);
    this.echoOut.connect(this.master);
    this.echoOut.connect(this.rev);
    // 파트마다: 음량 → (마스터, 잔향 보내기, 메아리 보내기)
    this.parts = {};
    for (const p of ALL_PARTS) {
      const g = ctx.createGain(); g.gain.value = 0;
      const rs = ctx.createGain(); rs.gain.value = 0;
      g.connect(this.master); g.connect(rs).connect(this.rev);
      let es = null;
      if (ECHO_PARTS.includes(p)) { es = ctx.createGain(); es.gain.value = 0; g.connect(es).connect(this.echoIn); }
      this.parts[p] = { g, rs, es };
    }
    this.voices = [];
    this.track = null;
    this.pending = null;
    this.running = false;
  }

  get spec() { return themeTrack(this.theme, this.track); }
  get stepDur() { return 60 / this.spec.bpm / 4; }
  get steps() { return this.spec.steps; }
  position() {
    return { theme: this.theme, track: this.track, bar: Math.floor(this.step / this.steps), step: this.step % this.steps, pass: this.pass };
  }

  start(track, t, fadeIn = 1.2) {
    this.track = track;
    this.step = 0;
    this.pass = 0;
    this.nextTime = t;
    this.running = true;
    this.applyMix(t, 0.001);
    this.loadBar();
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(0, t);
    this.master.gain.linearRampToValueAtTime(1, t + fadeIn);
  }

  // 멈추기: fade초 동안 줄이고 모든 음을 끊는다
  stop(t, fade = 0.6) {
    this.running = false;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + fade);
    for (const v of this.voices) v.release(t + fade, 0.05);
    this.voices = [];
  }

  setTrack(name) {
    if (!MIX[name]) return;
    this.pending = name === this.track ? null : name;
  }

  applyMix(t, tau = 0.08) {
    const M = mixFor(this.theme, this.track);
    const on = this.spec.parts;
    for (const p of ALL_PARTS) {
      let lv = on.includes(p) ? (this.unity ? 1 : M[p] ?? 0) : 0;
      if (this.solo && p !== this.solo) lv = 0;
      const P = this.parts[p];
      P.g.gain.setTargetAtTime(lv, t, tau);
      P.rs.gain.setTargetAtTime(M.rev * (REV_PART[p] ?? 1), t, tau);
      if (P.es) P.es.gain.setTargetAtTime(M.echo, t, tau);
    }
    // 메아리 간격: 4/4는 점8분음표, 6/8은 4분음표. 바뀌면 소리가 미끄러지지 않도록 메아리를 잠깐 끄고 바꾼다
    const d = this.stepDur * (this.steps === 12 ? 4 : 3);
    if (Math.abs(d - (this.delayNow ?? 0)) > 1e-4) {
      const eg = this.echoOut.gain, dt = this.delay.delayTime;
      if (this.delayNow === undefined) dt.setValueAtTime(d, t);
      else {
        eg.setTargetAtTime(0, t, 0.01);
        dt.setValueAtTime(d, t + 0.06);
        this.fb.gain.setValueAtTime(0, t + 0.05);
        this.fb.gain.setValueAtTime(0.28, t + 0.07);
        eg.setTargetAtTime(1, t + 0.07, 0.05);
      }
      this.delayNow = d;
    }
  }

  loadBar() {
    const bar = Math.floor(this.step / this.steps);
    this.barEv = themeBarEvents(this.theme, this.track, bar, this.pass);
  }

  // 스윙: 8분음표 뒷박을 늦춘다 (swing 1이면 셋잇단 느낌)
  offset(s) {
    const sw = this.spec.swing;
    return sw && s % 4 === 2 ? sw * this.stepDur * 0.667 : 0;
  }

  // 박 경계에서 곡 바꾸기
  switchNow(t) {
    const from = this.spec, to = themeTrack(this.theme, this.pending);
    const tempoChanged = from.bpm !== to.bpm;
    this.voices = this.voices.filter((v) => {
      if (v.end <= t) return false;
      if (tempoChanged || !to.parts.includes(v.part)) { v.release(t, tempoChanged ? 0.08 : 0.15); return false; }
      return true;
    });
    const added = to.parts.filter((p) => !from.parts.includes(p));
    this.track = this.pending;
    this.pending = null;
    this.applyMix(t, tempoChanged ? 0.05 : 0.08);
    this.loadBar();
    // 길게 끄는 음은 남은 길이만큼 바로 다시 울린다
    const s = this.step % this.steps;
    for (const ev of this.barEv) {
      if (!SUSTAIN_PARTS.includes(ev.part) || ev.len < 6 || !(ev.at < s && ev.at + ev.len > s)) continue;
      if (!tempoChanged && !added.includes(ev.part)) continue;
      this.play({ ...ev, at: s, len: ev.at + ev.len - s, vel: ev.vel * 0.85 }, t);
    }
  }

  play(ev, t) {
    if (this.solo && ev.part !== this.solo) return;
    const s0 = ev.at;
    const dur = ev.len * this.stepDur + this.offset((s0 + ev.len) % this.steps) - this.offset(s0 % this.steps);
    const P = this.parts[ev.part];
    const jitter = ev.part === 'drums' ? 0.002 : 0.006;
    const tt = t + this.offset(s0 % this.steps) + this.rand() * jitter;
    const vel = ev.vel * (0.93 + this.rand() * 0.1);
    let voice;
    if (ev.inst) voice = synthVoice(this.ctx, P.g, PRESETS[ev.inst], ev.note, vel, tt, dur);
    else voice = INSTRUMENTS[ev.part](this.ctx, P.g, { ...ev, vel }, tt, dur);
    voice.part = ev.part;
    this.voices.push(voice);
  }

  pump(now, until) {
    if (!this.running) return;
    // 오래 멈췄다 돌아오면(탭 전환 등) 밀린 음을 몰아서 내지 않고 지금부터 이어 간다
    if (this.nextTime < now - 0.25) this.nextTime = now + 0.05;
    while (this.nextTime < until) {
      const t = this.nextTime;
      const s = this.step % this.steps;
      const beat = this.steps === 12 ? 6 : 4;
      if (this.pending && s % beat === 0) this.switchNow(t);
      for (const ev of this.barEv) if (ev.at === s) this.play(ev, t);
      this.nextTime += this.stepDur;
      this.step++;
      if (this.step >= this.steps * BARS) { this.step = 0; this.pass++; }
      if (this.step % this.steps === 0) this.loadBar();
    }
    if (this.voices.length > 96) this.voices = this.voices.filter((v) => v.end > now);
  }
}

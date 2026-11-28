// 배경음악 악기 (v0.10)
// 칩튠 바탕이지만 덜 전자음처럼 들리도록:
//  - 펄스·삼각파의 높은 배음을 깎은 파형(PeriodicWave)을 쓰고, 소리가 나는 동안 저역 통과 필터를 조금씩 닫는다
//  - 두 오실레이터를 아주 조금 어긋나게 겹쳐(±몇 cent) 소리를 두껍게 하고, 긴 음에는 늦게 들어오는 떨림(비브라토)을 준다
//  - 공간감은 재생기(sequencer.js)의 잔향·메아리가 맡는다
// DOM을 쓰지 않으므로 OfflineAudioContext(미리 듣기 파일 만들기)에서도 같은 소리가 난다.

const kits = new WeakMap();

// 문맥(ctx)마다 한 번 만들어 두는 파형·잡음·잔향
export function kit(ctx) {
  let k = kits.get(ctx);
  if (k) return k;
  k = { waves: makeWaves(ctx), noise: makeNoise(ctx), ir: null };
  kits.set(ctx, k);
  return k;
}

function makeWaves(ctx) {
  const N = 40;
  const wave = (fn) => {
    const re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) { const [a, b] = fn(n); re[n] = a; im[n] = b; }
    return ctx.createPeriodicWave(re, im);
  };
  const soft = (n, c) => 1 / (1 + (n / c) ** 2);
  return {
    // 25% 펄스: 배음 진폭 (2/nπ)·sin(nπd), 8배음 위로 부드럽게 깎음
    pulse: wave((n) => [(2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) * soft(n, 8), 0]),
    // 12.5% 펄스 (조금 더 가는 소리, 화음 음에)
    thin: wave((n) => [(2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.125) * soft(n, 7), 0]),
    // 삼각파: 홀수 배음 1/n², 위쪽을 조금 더 깎음
    tri: wave((n) => [0, n % 2 ? ((n % 4 === 1 ? 1 : -1) / (n * n)) * soft(n, 9) : 0]),
  };
}

function makeNoise(ctx) {
  const len = ctx.sampleRate;
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = (s / 0x3fffffff) - 1; }
  return b;
}

// 잔향 응답: 시간이 지날수록 어두워지는 잡음 꼬리 (seconds 길이, 스테레오)
export function impulse(ctx, seconds = 2.4, tau = 0.62) {
  const k = kit(ctx);
  if (k.ir) return k.ir;
  const sr = ctx.sampleRate, len = Math.floor(sr * seconds);
  const b = ctx.createBuffer(2, len, sr);
  let s = 987654;
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let y = 0;
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345 + ch) & 0x7fffffff;
      const x = (s / 0x3fffffff) - 1;
      const t = i / sr;
      const a = 0.55 - 0.45 * Math.min(1, t / seconds); // 저역 통과 계수: 꼬리로 갈수록 어둡게
      y += a * (x - y);
      const pre = t < 0.015 ? t / 0.015 : 1;
      d[i] = y * Math.exp(-t / tau) * pre;
    }
  }
  k.ir = b;
  return b;
}

export const hz = (n) => 440 * 2 ** ((n - 69) / 12);

// ------------------------------------------------------------ 공통 부품
// 모든 음은 kill 이득을 거쳐 나간다. 곡을 바꿀 때 kill만 닫으면 예정된 엔벨로프와 상관없이 깔끔히 끊긴다.
function voiceShell(ctx, dest, stopAt, nodes) {
  const kill = ctx.createGain();
  kill.connect(dest);
  let end = stopAt;
  return {
    kill,
    get end() { return end; },
    release(t, tau = 0.06) {
      if (t >= end) return;
      kill.gain.setValueAtTime(1, t);
      kill.gain.setTargetAtTime(0, t, tau);
      const s = t + tau * 7;
      for (const nd of nodes) { try { nd.stop(s); } catch (e) { /* 이미 멈춤 */ } }
      end = s;
    },
  };
}

function oscOf(ctx, wave, f, cents = 0) {
  const o = ctx.createOscillator();
  if (typeof wave === 'string') o.type = wave; else o.setPeriodicWave(wave);
  o.frequency.value = f;
  o.detune.value = cents;
  return o;
}

// 붙임(a)·감쇠(d, 시간 상수)·지속(s 비율)·떼기(r, 시간 상수). off는 떼는 시각.
function adsr(param, t, peak, a, d, s, off, r) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + a);
  param.setTargetAtTime(peak * s, t + a, d);
  param.setTargetAtTime(0, Math.max(off, t + a), r);
}

// ------------------------------------------------------------ 악기
// 모두 (ctx, dest, ev, t, dur) → voice. ev.note(MIDI), ev.vel(0~1)

// 멜로디: 25% 펄스 두 겹, 필터가 열렸다 닫히는 짧은 '퉁' 뒤 지속, 긴 음에 늦은 비브라토
function lead(ctx, dest, ev, t, dur) {
  const K = kit(ctx), f = hz(ev.note), v = ev.vel;
  const off = t + Math.max(0.06, dur * 0.92);
  const stopAt = off + 0.5;
  const o1 = oscOf(ctx, K.waves.pulse, f, -5), o2 = oscOf(ctx, K.waves.pulse, f, 5);
  const nodes = [o1, o2];
  const sh = voiceShell(ctx, dest, stopAt, nodes);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.connect(amp);
  const m = ctx.createGain(); m.gain.value = 0.5; m.connect(lp);
  o1.connect(m); o2.connect(m);
  lp.frequency.setValueAtTime(Math.min(f * 7, 6000), t);
  lp.frequency.setTargetAtTime(Math.max(f * 2.6, 1000), t + 0.01, 0.16);
  adsr(amp.gain, t, 0.26 * v, 0.008, 0.18, 0.62, off, 0.07);
  if (dur > 0.38) {
    const lfo = oscOf(ctx, 'sine', 5.3), dep = ctx.createGain();
    dep.gain.setValueAtTime(0, t);
    dep.gain.setValueAtTime(0, t + 0.24);
    dep.gain.linearRampToValueAtTime(11, Math.min(off, t + 0.7));
    lfo.connect(dep); dep.connect(o1.detune); dep.connect(o2.detune);
    lfo.start(t); lfo.stop(stopAt); nodes.push(lfo);
  }
  o1.start(t); o2.start(t); o1.stop(stopAt); o2.stop(stopAt);
  return sh;
}

// 멜로디 아래 화음 음: 가는 펄스 하나, 어둡게
function lead2(ctx, dest, ev, t, dur) {
  const K = kit(ctx), f = hz(ev.note), v = ev.vel;
  const off = t + Math.max(0.06, dur * 0.9), stopAt = off + 0.4;
  const o = oscOf(ctx, K.waves.thin, f, 3);
  const sh = voiceShell(ctx, dest, stopAt, [o]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.connect(amp);
  o.connect(lp);
  lp.frequency.setValueAtTime(Math.min(f * 4, 4000), t);
  lp.frequency.setTargetAtTime(Math.max(f * 2, 800), t + 0.01, 0.2);
  adsr(amp.gain, t, 0.2 * v, 0.012, 0.2, 0.6, off, 0.07);
  o.start(t); o.stop(stopAt);
  return sh;
}

// 화음 받침: 삼각파 두 겹 + 펄스 조금, 천천히 붙고 천천히 떨어진다
function pad(ctx, dest, ev, t, dur) {
  const K = kit(ctx), f = hz(ev.note), v = ev.vel;
  const off = t + dur * 0.97, stopAt = off + 0.9;
  const o1 = oscOf(ctx, K.waves.tri, f, -7), o2 = oscOf(ctx, K.waves.tri, f, 7), o3 = oscOf(ctx, K.waves.pulse, f, 0);
  const sh = voiceShell(ctx, dest, stopAt, [o1, o2, o3]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = 1500; lp.connect(amp);
  const g12 = ctx.createGain(); g12.gain.value = 0.42; g12.connect(lp);
  const g3 = ctx.createGain(); g3.gain.value = 0.16; g3.connect(lp);
  o1.connect(g12); o2.connect(g12); o3.connect(g3);
  adsr(amp.gain, t, 0.13 * v, 0.06, 0.4, 0.75, off, 0.14);
  [o1, o2, o3].forEach((o) => { o.start(t); o.stop(stopAt); });
  return sh;
}

// 베이스: 패미컴 같은 삼각파, 짧게 끊어서
function bass(ctx, dest, ev, t, dur) {
  const K = kit(ctx), f = hz(ev.note), v = ev.vel;
  const off = t + dur * 0.78, stopAt = off + 0.25;
  const o = oscOf(ctx, K.waves.tri, f);
  const sh = voiceShell(ctx, dest, stopAt, [o]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = Math.min(f * 8, 1400); lp.connect(amp);
  o.connect(lp);
  adsr(amp.gain, t, 0.42 * v, 0.004, 0.12, 0.7, off, 0.03);
  o.start(t); o.stop(stopAt);
  return sh;
}

// 도감 멜로디: 오르골처럼 퉁기고 울리며 사라지는 소리 (사인 + 위로 한 옥타브 조금)
function bell(ctx, dest, ev, t, dur) {
  const f = hz(ev.note), v = ev.vel;
  const off = t + Math.max(dur, 0.5), stopAt = off + 1.4;
  const o1 = oscOf(ctx, 'sine', f), o2 = oscOf(ctx, 'sine', f * 2, 2), o3 = oscOf(ctx, kit(ctx).waves.tri, f, -4);
  const sh = voiceShell(ctx, dest, stopAt, [o1, o2, o3]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const g2 = ctx.createGain(); g2.connect(amp);
  const g3 = ctx.createGain(); g3.gain.value = 0.35; g3.connect(amp);
  o1.connect(amp); o2.connect(g2); o3.connect(g3);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.2 * v, t + 0.005);
  amp.gain.setTargetAtTime(0.06 * v, t + 0.005, 0.45);
  amp.gain.setTargetAtTime(0, off, 0.35);
  g2.gain.setValueAtTime(0.3, t);
  g2.gain.setTargetAtTime(0, t, 0.12);
  [o1, o2, o3].forEach((o) => { o.start(t); o.stop(stopAt); });
  return sh;
}

// 도감 펼친 화음: 하프처럼 퉁기는 삼각파
function arp(ctx, dest, ev, t, dur) {
  const K = kit(ctx), f = hz(ev.note), v = ev.vel;
  const off = t + dur, stopAt = off + 0.8;
  const o = oscOf(ctx, K.waves.tri, f, 4);
  const sh = voiceShell(ctx, dest, stopAt, [o]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.connect(amp);
  o.connect(lp);
  lp.frequency.setValueAtTime(Math.min(f * 6, 3000), t);
  lp.frequency.setTargetAtTime(f * 1.8, t + 0.01, 0.3);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.14 * v, t + 0.006);
  amp.gain.setTargetAtTime(0, t + 0.006, 0.42);
  amp.gain.setTargetAtTime(0, off, 0.2);
  o.start(t); o.stop(stopAt);
  return sh;
}

// 도감 낮은 음: 사인파로 천천히
function sub(ctx, dest, ev, t, dur) {
  const f = hz(ev.note), v = ev.vel;
  const off = t + dur * 0.98, stopAt = off + 1.2;
  const o = oscOf(ctx, 'sine', f);
  const o2 = oscOf(ctx, kit(ctx).waves.tri, f, 0);
  const sh = voiceShell(ctx, dest, stopAt, [o, o2]);
  const amp = ctx.createGain(); amp.connect(sh.kill);
  const g2 = ctx.createGain(); g2.gain.value = 0.25; g2.connect(amp);
  o.connect(amp); o2.connect(g2);
  adsr(amp.gain, t, 0.22 * v, 0.25, 0.8, 0.8, off, 0.25);
  o.start(t); o.stop(stopAt); o2.start(t); o2.stop(stopAt);
  return sh;
}

// ------------------------------------------------------------ 드럼 (잡음 + 음정이 내려가는 사인)
function noiseSrc(ctx, t) {
  const s = ctx.createBufferSource();
  s.buffer = kit(ctx).noise;
  s.loop = true;
  s.start(t, Math.random() * 0.9);
  return s;
}

function drums(ctx, dest, ev, t) {
  const v = ev.vel;
  const nodes = [];
  let stopAt = t + 0.3;
  const out = ctx.createGain();
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const hit = (src, filter, peak, tau, len, atk = 0.002) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + atk);
    g.gain.setTargetAtTime(0, t + atk, tau);
    if (filter) { src.connect(filter); filter.connect(g); } else src.connect(g);
    g.connect(out);
    src.stop(t + len); nodes.push(src);
    stopAt = Math.max(stopAt, t + len);
  };
  switch (ev.kind) {
    case 'kick': {
      const o = oscOf(ctx, 'sine', 140);
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
      o.start(t);
      hit(o, null, 0.5 * v, 0.075, 0.45);
      hit(noiseSrc(ctx, t), filt('bandpass', 2600, 1), 0.06 * v, 0.006, 0.05);
      break;
    }
    case 'snare': {
      hit(noiseSrc(ctx, t), filt('bandpass', 2100, 0.8), 0.3 * v, 0.06, 0.4);
      const o = oscOf(ctx, kit(ctx).waves.tri, 190);
      o.frequency.setValueAtTime(190, t);
      o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
      o.start(t);
      hit(o, null, 0.2 * v, 0.045, 0.3);
      break;
    }
    case 'hat': hit(noiseSrc(ctx, t), filt('highpass', 7500), 0.085 * v, 0.016, 0.12); break;
    case 'open': hit(noiseSrc(ctx, t), filt('highpass', 7000), 0.07 * v, 0.1, 0.6); break;
    case 'crash': hit(noiseSrc(ctx, t), filt('highpass', 4500, 0.5), 0.09 * v, 0.5, 2.6); break;
    // v0.11 테마용
    case 'ride': {
      hit(noiseSrc(ctx, t), filt('bandpass', 5200, 1.2), 0.07 * v, 0.22, 1.4);
      const o = oscOf(ctx, 'sine', 3400); o.start(t);
      hit(o, null, 0.018 * v, 0.3, 1.4);
      break;
    }
    case 'brush': hit(noiseSrc(ctx, t), filt('bandpass', 2600, 0.7), 0.16 * v, 0.09, 0.5, 0.012); break;
    case 'shaker': hit(noiseSrc(ctx, t), filt('bandpass', 7000, 1), 0.06 * v, 0.035, 0.2, 0.006); break;
    case 'tamb': {
      hit(noiseSrc(ctx, t), filt('highpass', 7500), 0.08 * v, 0.06, 0.4);
      hit(noiseSrc(ctx, t), filt('bandpass', 9500, 3), 0.05 * v, 0.1, 0.5);
      break;
    }
    case 'tom': {
      const o = oscOf(ctx, 'sine', 125);
      o.frequency.setValueAtTime(125, t);
      o.frequency.exponentialRampToValueAtTime(85, t + 0.15);
      o.start(t);
      hit(o, null, 0.42 * v, 0.12, 0.6);
      break;
    }
    default: break;
  }
  const sh = voiceShell(ctx, dest, stopAt, nodes);
  out.connect(sh.kill);
  return sh;
}

export const INSTRUMENTS = { lead, lead2, pad, bass, bell, arp, sub, drums };
export const PARTS = Object.keys(INSTRUMENTS);

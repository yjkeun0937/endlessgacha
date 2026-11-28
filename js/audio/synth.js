// 설정으로 고르는 범용 악기 (배경음악 후보용). DOM을 쓰지 않는다.
// P = {
//   osc: [{ w: 'pulse'|'thin'|'sq'|'tri'|'sine', mul: 배수, det: cent, g: 이득 }],
//   a: 붙임초, d: 감쇠 시간상수, s: 지속 비율(0이면 퉁기는 소리), peak, r: 떼기 시간상수, gate: 길이 비율,
//   lp: { from: f배수, to: f배수, tau, q, max, min },
//   vib: { rate, depth(cent), delay, ramp },
//   breath: { g, q, tau }  // 입김 잡음 (피리 같은 소리)
// }
import { kit, hz } from './instruments.js';

const waveCache = new WeakMap();
function waves(ctx) {
  let w = waveCache.get(ctx);
  if (w) return w;
  const N = 40;
  const mk = (fn) => {
    const re = new Float32Array(N + 1), im = new Float32Array(N + 1);
    for (let n = 1; n <= N; n++) { const [a, b] = fn(n); re[n] = a; im[n] = b; }
    return ctx.createPeriodicWave(re, im);
  };
  const soft = (n, c) => 1 / (1 + (n / c) ** 2);
  const pulse = (d, c) => mk((n) => [(2 / (n * Math.PI)) * Math.sin(n * Math.PI * d) * soft(n, c), 0]);
  w = {
    pulse: pulse(0.25, 8),
    thin: pulse(0.125, 7),
    sq: mk((n) => [0, n % 2 ? (1 / n) * soft(n, 6) : 0]),
    tri: mk((n) => [0, n % 2 ? ((n % 4 === 1 ? 1 : -1) / (n * n)) * soft(n, 9) : 0]),
  };
  waveCache.set(ctx, w);
  return w;
}

export function synthVoice(ctx, dest, P, note, vel, t, dur) {
  const W = waves(ctx);
  const f = hz(note);
  const pluck = !P.s;
  const off = t + Math.max(0.04, dur * (P.gate ?? 0.92));
  const r = P.r ?? 0.08;
  const stopAt = off + r * 7 + (pluck ? 0.05 : 0);
  const kill = ctx.createGain();
  kill.connect(dest);
  const amp = ctx.createGain();
  amp.connect(kill);
  let head = amp;
  if (P.lp) {
    const L = P.lp;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = L.q ?? 0.5;
    const cl = (x) => Math.max(L.min ?? 250, Math.min(L.max ?? 6000, x));
    lp.frequency.setValueAtTime(cl(f * L.from), t);
    lp.frequency.setTargetAtTime(cl(f * L.to), t + 0.005, L.tau ?? 0.2);
    lp.connect(amp);
    head = lp;
  }
  const nodes = [];
  const oscs = [];
  for (const o of P.osc) {
    const os = ctx.createOscillator();
    if (o.w === 'sine') os.type = 'sine'; else os.setPeriodicWave(W[o.w]);
    os.frequency.value = f * (o.mul ?? 1);
    os.detune.value = o.det ?? 0;
    const g = ctx.createGain();
    g.gain.value = o.g ?? 1;
    os.connect(g).connect(head);
    os.start(t); os.stop(stopAt);
    nodes.push(os); oscs.push(os);
  }
  if (P.breath) {
    const B = P.breath;
    const n = ctx.createBufferSource();
    n.buffer = kit(ctx).noise; n.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(f * 2, 8000); bp.Q.value = B.q ?? 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(B.g, t + 0.02);
    g.gain.setTargetAtTime(B.g * 0.35, t + 0.02, B.tau ?? 0.08);
    g.gain.setTargetAtTime(0, off, r);
    n.connect(bp).connect(g).connect(amp);
    n.start(t, Math.random() * 0.5); n.stop(stopAt);
    nodes.push(n);
  }
  const peak = (P.peak ?? 0.25) * vel;
  const a = P.a ?? 0.008;
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(peak, t + a);
  amp.gain.setTargetAtTime(peak * (P.s ?? 0), t + a, P.d ?? 0.2);
  amp.gain.setTargetAtTime(0, Math.max(off, t + a), r);
  if (P.vib && dur > (P.vib.delay ?? 0.25) + 0.1) {
    const V = P.vib;
    const lfo = ctx.createOscillator(); lfo.frequency.value = V.rate ?? 5.3;
    const dep = ctx.createGain();
    dep.gain.setValueAtTime(0, t);
    dep.gain.setValueAtTime(0, t + (V.delay ?? 0.25));
    dep.gain.linearRampToValueAtTime(V.depth ?? 10, Math.min(off, t + (V.delay ?? 0.25) + (V.ramp ?? 0.4)));
    lfo.connect(dep);
    for (const os of oscs) dep.connect(os.detune);
    lfo.start(t); lfo.stop(stopAt);
    nodes.push(lfo);
  }
  let end = stopAt;
  return {
    get end() { return end; },
    release(tt, tau = 0.06) {
      if (tt >= end) return;
      kill.gain.setValueAtTime(1, tt);
      kill.gain.setTargetAtTime(0, tt, tau);
      for (const nd of nodes) { try { nd.stop(tt + tau * 7); } catch (e) { /* 이미 멈춤 */ } }
      end = tt + tau * 7;
    },
  };
}

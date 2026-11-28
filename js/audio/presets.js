// 배경음악 테마 악기 설정 (v0.11). js/audio/synth.js의 synthVoice가 쓴다.
// 이름은 js/core/themes.js 악보의 inst와 같다.
export const PRESETS = {
  // 뽑기 화면 후보 때 만든 소리
  clar: { osc: [{ w: 'sq', g: 0.7 }, { w: 'sq', det: 6, g: 0.3 }], a: 0.025, d: 0.3, s: 0.75, peak: 0.25, r: 0.07, gate: 0.9, lp: { from: 5, to: 3, tau: 0.2, q: 0.7, max: 4500 }, vib: { rate: 5, depth: 12, delay: 0.2, ramp: 0.3 }, breath: { g: 0.04, q: 1.5 } },
  ep: { osc: [{ w: 'sine', g: 0.8 }, { w: 'sine', mul: 2, g: 0.15 }, { w: 'tri', det: 4, g: 0.3 }], a: 0.004, d: 0.5, s: 0, peak: 0.16, gate: 1, r: 0.12 },
  upright: { osc: [{ w: 'tri' }, { w: 'sine', g: 0.4 }], a: 0.006, d: 0.25, s: 0.35, peak: 0.4, gate: 0.85, r: 0.06, lp: { from: 6, to: 3, tau: 0.1, max: 1500 } },
  calliope: { osc: [{ w: 'pulse', g: 0.6 }, { w: 'tri', g: 0.4, det: 5 }], a: 0.01, d: 0.15, s: 0.8, peak: 0.24, gate: 0.75, r: 0.04, lp: { from: 6, to: 4, tau: 0.15, max: 5000 }, vib: { rate: 6.5, depth: 8, delay: 0.12, ramp: 0.15 } },
  stab: { osc: [{ w: 'thin', g: 0.6 }, { w: 'tri', g: 0.4, det: -5 }], a: 0.004, d: 0.08, s: 0.5, peak: 0.11, gate: 0.6, r: 0.03, lp: { from: 5, to: 2.5, tau: 0.06, max: 3500 } },
  tuba: { osc: [{ w: 'tri' }, { w: 'sq', g: 0.25 }], a: 0.012, d: 0.12, s: 0.6, peak: 0.42, gate: 0.65, r: 0.04, lp: { from: 5, to: 3, tau: 0.08, max: 1200 } },
  glass: { osc: [{ w: 'tri', g: 0.7 }, { w: 'sine', mul: 2, g: 0.12 }, { w: 'tri', det: 7, g: 0.3 }], a: 0.02, d: 0.6, s: 0.6, peak: 0.26, gate: 0.95, r: 0.18, lp: { from: 6, to: 3.5, tau: 0.3, max: 5000 }, vib: { rate: 4.6, depth: 9, delay: 0.35, ramp: 0.5 } },
  twinkle: { osc: [{ w: 'thin', g: 0.5 }, { w: 'sine', g: 0.5 }], a: 0.003, d: 0.22, s: 0, peak: 0.09, gate: 1, r: 0.1, lp: { from: 8, to: 3, tau: 0.08, max: 6000 } },
  softbass: { osc: [{ w: 'tri' }, { w: 'sine', g: 0.5 }], a: 0.02, d: 0.4, s: 0.7, peak: 0.38, gate: 0.95, r: 0.15, lp: { from: 4, to: 2.5, tau: 0.2, max: 900 } },
  flute: { osc: [{ w: 'sine', g: 0.7 }, { w: 'tri', g: 0.35, det: 3 }, { w: 'sine', mul: 2, g: 0.08 }], a: 0.05, d: 0.3, s: 0.85, peak: 0.26, gate: 0.9, r: 0.08, vib: { rate: 5.2, depth: 14, delay: 0.18, ramp: 0.3 }, breath: { g: 0.07, q: 2.5, tau: 0.06 } },
  guitar: { osc: [{ w: 'tri', g: 0.6 }, { w: 'thin', g: 0.25, det: 3 }], a: 0.003, d: 0.35, s: 0, peak: 0.13, gate: 1, r: 0.1, lp: { from: 7, to: 2, tau: 0.12, max: 4500 } },
  hero: { osc: [{ w: 'pulse', det: -6, g: 0.5 }, { w: 'pulse', det: 6, g: 0.5 }], a: 0.006, d: 0.15, s: 0.7, peak: 0.26, gate: 0.88, r: 0.05, lp: { from: 8, to: 4, tau: 0.15, max: 6000 }, vib: { rate: 6, depth: 14, delay: 0.18, ramp: 0.2 } },
  drivebass: { osc: [{ w: 'tri' }, { w: 'pulse', g: 0.15 }], a: 0.004, d: 0.08, s: 0.6, peak: 0.42, gate: 0.6, r: 0.03, lp: { from: 6, to: 3, tau: 0.06, max: 1400 } },
  // 도감 곡의 부드러운 소리 (v0.11)
  vibe: { osc: [{ w: 'sine', g: 0.85 }, { w: 'sine', mul: 4, g: 0.08 }, { w: 'tri', det: 3, g: 0.2 }], a: 0.004, d: 0.7, s: 0.25, peak: 0.26, gate: 0.95, r: 0.35, vib: { rate: 5.5, depth: 6, delay: 0.1, ramp: 0.3 } },
  softpad: { osc: [{ w: 'tri', det: -7, g: 0.42 }, { w: 'tri', det: 7, g: 0.42 }, { w: 'pulse', g: 0.12 }], a: 0.12, d: 0.5, s: 0.8, peak: 0.12, gate: 0.98, r: 0.3, lp: { from: 4, to: 3, tau: 0.5, max: 1500 } },
  musicbox: { osc: [{ w: 'sine', g: 0.8 }, { w: 'sine', mul: 2, det: 2, g: 0.22 }, { w: 'tri', det: -4, g: 0.25 }], a: 0.004, d: 0.5, s: 0.25, peak: 0.22, gate: 1, r: 0.4 },
  harp: { osc: [{ w: 'tri', g: 0.7 }, { w: 'sine', g: 0.3 }], a: 0.003, d: 0.45, s: 0, peak: 0.13, gate: 1, r: 0.25, lp: { from: 6, to: 2, tau: 0.2, max: 4000 } },
  softflute: { osc: [{ w: 'sine', g: 0.7 }, { w: 'tri', g: 0.35, det: 3 }, { w: 'sine', mul: 2, g: 0.06 }], a: 0.08, d: 0.3, s: 0.85, peak: 0.22, gate: 0.92, r: 0.12, vib: { rate: 5, depth: 10, delay: 0.25, ramp: 0.35 }, breath: { g: 0.04, q: 2.5, tau: 0.08 } },
  softlead: { osc: [{ w: 'pulse', det: -4, g: 0.4 }, { w: 'tri', det: 4, g: 0.6 }], a: 0.02, d: 0.4, s: 0.7, peak: 0.24, gate: 0.92, r: 0.12, lp: { from: 4, to: 2.5, tau: 0.3, max: 2500 }, vib: { rate: 5, depth: 8, delay: 0.3, ramp: 0.4 } },
};

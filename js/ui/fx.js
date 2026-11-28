// 시각 효과(입자 터짐)와 시험용 효과음
// 효과음은 파일 없이 Web Audio로 합성한다. 브라우저 정책상 첫 터치·클릭 뒤부터 소리가 난다.

// ------------------------------------------------------------ 입자
// layer: 위치 기준이 되는 요소(무대 좌표와 같은 화면 요소). x, y: 무대 좌표
export function particles(layer, x, y, { colors = ['#FFD35A'], count = 14, spread = 60, size = 8, ms = 700, z = 30 } = {}) {
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    const s = size * (0.5 + Math.random() * 0.8);
    const c = colors[i % colors.length];
    const square = Math.random() < 0.35;
    Object.assign(p.style, {
      position: 'absolute', left: `${x - s / 2}px`, top: `${y - s / 2}px`, width: `${s}px`, height: `${s}px`,
      borderRadius: square ? '2px' : '50%', background: c, pointerEvents: 'none', zIndex: z,
      boxShadow: `0 0 ${s}px ${c}`,
    });
    layer.append(p);
    const a = Math.random() * Math.PI * 2;
    const d = spread * (0.45 + Math.random() * 0.75);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - spread * 0.15;
    const dur = ms * (0.7 + Math.random() * 0.5);
    p.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(.2) rotate(${square ? 180 : 0}deg)`, opacity: 0 },
    ], { duration: dur, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' });
    setTimeout(() => p.remove(), dur + 30);
  }
}

// 요소 안의 한 점(비율 fx, fy)에서 입자를 터뜨린다. layer는 el의 위치 기준 조상(position이 있는 요소).
// 위치는 offset 합으로 구하므로, layer 위쪽에 확대·회전이 걸려 있어도(계통수 노드 안) 맞다.
export function particlesAt(layer, el, fx, fy, opts) {
  let x = el.offsetWidth * fx, y = el.offsetHeight * fy, e = el;
  while (e && e !== layer) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  particles(layer, x, y, opts);
}

// 화면 가운데에서 크게 터지는 효과 (그룹 컴플리트 메시지 뒤)
export function bigBurst(layer, x, y, colors, z = 19) {
  const ring = document.createElement('div');
  Object.assign(ring.style, {
    position: 'absolute', left: `${x - 40}px`, top: `${y - 40}px`, width: '80px', height: '80px', borderRadius: '50%',
    border: `6px solid ${colors[0]}`, pointerEvents: 'none', zIndex: z,
  });
  layer.append(ring);
  ring.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: 'scale(9)', opacity: 0 }], { duration: 900, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => ring.remove(), 950);
  particles(layer, x, y, { colors, count: 46, spread: 360, size: 14, ms: 1100, z });
  setTimeout(() => particles(layer, x, y, { colors, count: 26, spread: 240, size: 10, ms: 900, z }), 160);
}

// ------------------------------------------------------------ 효과음
let ctx = null;
let enabled = true;
export function setSoundEnabled(on) { enabled = on; }

function audio() {
  if (!enabled) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// 첫 사용자 입력 때 오디오를 깨워 둔다 (모바일 브라우저 정책)
export function primeAudio() {
  const wake = () => { if (enabled) audio(); window.removeEventListener('pointerdown', wake); };
  window.addEventListener('pointerdown', wake);
}

// 게이지가 차오르는 소리: ms 동안 음이 올라가며 짧은 틱이 이어진다
export function sfxFill(ms) {
  const a = audio();
  if (!a || ms < 40) return;
  const t0 = a.currentTime;
  const dur = ms / 1000;
  const ticks = Math.max(3, Math.round(dur * 22));
  for (let i = 0; i < ticks; i++) {
    const t = t0 + (dur * i) / ticks;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(420 + (700 * i) / ticks, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + 0.05);
  }
}

// 게이지가 가득 찼을 때: 밝게 울리는 두 음
export function sfxFull() {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime;
  [[1318.5, 0], [1975.5, 0.07]].forEach(([f, dt]) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0 + dt);
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.16, t0 + dt + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.45);
    o.connect(g).connect(a.destination);
    o.start(t0 + dt);
    o.stop(t0 + dt + 0.5);
  });
}

// 끝 요약: "짜잔~" (짧은 두 음 + 화음이 길게 울린다)
export function sfxTada() {
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + 0.02;
  const note = (f, at, len, vol, type = 'triangle') => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0 + at);
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(vol, t0 + at + 0.015);
    g.gain.setValueAtTime(vol, t0 + at + len * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    o.connect(g).connect(a.destination);
    o.start(t0 + at);
    o.stop(t0 + at + len + 0.05);
  };
  // 짜(G5 짧게) 잔~(C6 화음 길게)
  note(783.99, 0, 0.16, 0.12);
  [1046.5, 1318.5, 1568.0].forEach((f, i) => note(f, 0.17, 1.1, i ? 0.07 : 0.11));
  note(523.25, 0.17, 1.1, 0.06, 'sine');
}

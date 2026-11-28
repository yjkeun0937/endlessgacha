// 뽑기 결과 화면: 뒷면 카드가 뿌려지듯 날아와 격자에 놓이고, 모두 놓이면 자동으로 뒤집힌다(5초 안).
// 화면을 누르면 결과 요약 박스, 다시 누르면 뽑기 후 처리 화면.
import { h, icons, cardEl, stars, openOverlay, n } from '../ui/dom.js';
import { STAR_COLORS } from '../core/rules.js';
import { particlesAt } from '../ui/fx.js';

const LAYOUT = { 1: [1, 1], 10: [2, 5], 100: [5, 20], 200: [10, 20], 500: [20, 25] };

function gridFor(k) {
  if (LAYOUT[k]) return LAYOUT[k];
  const cols = Math.ceil(Math.sqrt(k * 1.6));
  return [Math.ceil(k / cols), cols];
}

export function resultScreen(app, root, { id, res, snapshot }) {
  root.classList.add('result');
  const L = app.L(id);
  const W = app.view.W, H = app.view.H;
  const k = res.draws.length;
  const [rows, cols] = gridFor(k);
  const gap = k >= 200 ? 4 : k >= 100 ? 8 : 18;
  const availW = W - 80, availH = H - 110;
  let cw = Math.min((availW - gap * (cols - 1)) / cols, (availH - gap * (rows - 1)) / rows / 1.5);
  if (k === 1) cw = Math.min(cw, 320);
  if (k === 10) cw = Math.min(cw, 210);
  const ch = cw * 1.5;
  const gw = cols * cw + (cols - 1) * gap, gh = rows * ch + (rows - 1) * gap;
  const ox = (W - gw) / 2, oy = 34 + (availH - gh) / 2;
  const field = h('div', { class: 'flyfield' });
  const note = h('div', { class: 'tapnote' }, '');
  root.append(field, note);

  const variant = k <= 10 ? 'full' : 'mini';
  const flies = [];
  const staggerTotal = Math.min(2000, k * 70);
  const step = k > 1 ? staggerTotal / k : 0;
  const anims = [];
  res.draws.forEach((ci, i) => {
    const x = ox + (i % cols) * (cw + gap), y = oy + Math.floor(i / cols) * (ch + gap);
    const silver = ci < 0;
    const star = silver ? 0 : L.cards[ci].s;
    // 뒷면은 모두 같다 (뒤집혀야 성급·발견을 알 수 있다)
    const back = h('div', { class: 'face back' });
    let front;
    if (silver) {
      front = h('div', { class: 'face front' }, h('div', { class: 'aura' }), icons.silver(Math.min(cw * 0.5, 90)));
    } else {
      const c = cardEl(app, L, ci, star, { size: cw, variant: variant === 'mini' ? 'mini' : 'full' });
      if (variant === 'mini' && cw < 60) c.querySelector('.nm').style.display = 'none';
      front = h('div', { class: 'face front' }, c);
    }
    const fly = h('div', { class: `fly${silver ? ' silver' : ''}`, style: { left: `${x}px`, top: `${y}px`, width: `${cw}px`, height: `${ch}px` } },
      h('div', { class: 'inner' }, back, front));
    fly.dataset.star = silver ? 'silver' : String(star);
    field.append(fly);
    flies.push(fly);
    // 화면 아래 가운데에서 뿌려지듯 날아온다
    const sx = W / 2 - x - cw / 2 + (Math.random() - 0.5) * 300;
    const sy = H + 80 - y;
    const rot = (Math.random() - 0.5) * 140;
    anims.push(fly.animate([
      { transform: `translate(${sx}px, ${sy}px) rotate(${rot}deg) scale(.5)`, opacity: 0.2 },
      { transform: 'translate(0,0) rotate(0) scale(1)', opacity: 1 },
    ], { duration: 520, delay: i * step, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' }));
  });

  let phase = 'flying';
  // 뒤집히는 순간 3성(과 은색 티켓) 카드 둘레에 반짝이가 터진다
  const sparkle = (f) => {
    const s = f.dataset.star;
    if (s !== '3' && s !== 'silver') return;
    const big = k <= 10;
    const colors = s === '3' ? ['#F5B800', '#FFE07A', '#FFF6C8', '#FFFFFF'] : ['#C9D2DE', '#FFFFFF', '#9FB0C6'];
    particlesAt(field, f, 0.5, 0.5, { colors, count: big ? 34 : 14, spread: big ? 170 : 60, size: big ? 12 : 7, ms: 800, z: 5 });
  };
  const flipAll = () => {
    flies.forEach((f, i) => setTimeout(() => {
      f.classList.add('flipped');
      setTimeout(() => sparkle(f), 250); // 카드가 반쯤 돌아 앞면이 보이기 시작할 때
    }, k > 50 ? 0 : i * 40));
    phase = 'shown';
    note.textContent = '화면을 누르면 다음으로';
  };
  const flipTimer = setTimeout(flipAll, staggerTotal + 650);

  let sumOv = null;
  const onTap = () => {
    if (phase === 'flying') {
      clearTimeout(flipTimer);
      anims.forEach((a) => a.finish());
      flipAll();
      return;
    }
    if (phase === 'shown') { phase = 'summary'; sumOv = showSummary(); return; }
  };
  root.addEventListener('pointerup', onTap);

  function showSummary() {
    const s = res.summary;
    const three = h('div', { class: 'three' });
    dragScroll(app, three);
    if (!s.three.length) three.append(h('div', { style: { color: '#888', fontSize: '20px', alignSelf: 'center' } }, '이번 뽑기에는 3성 카드가 없습니다.'));
    for (const t of s.three) {
      const it = h('div', { class: 'it' }, cardEl(app, L, t.ci, 3, { size: 120, variant: 'small', hideNatal: true }),
        h('div', { class: 'cnt num' }, t.cnt > 1 ? `×${t.cnt}` : ''));
      if (t.isNew) it.append(h('div', { class: 'tag', style: { color: STAR_COLORS[3].line } }, 'NEW'));
      three.append(it);
    }
    const row = (star) => h('div', { class: 'r' }, stars(star, { size: 22, count: star }),
      h('span', { class: 'num', style: { fontWeight: 700 } }, `×${n(s.byStar[star].n)}`),
      h('span', { class: 'num', style: { color: '#6A6A66' } }, `(신규 ${n(s.byStar[star].nw)})`));
    let ov;
    const x = h('button', { class: 'btn xclose', title: '닫기', onclick: () => ov.close() }, '×');
    const d = h('div', { class: 'dialog summary' }, x,
      h('h2', {}, `뽑기 결과 · ${n(s.n)}회`),
      h('div', { style: { fontSize: '17px', color: '#6A6A66' } }, '이번에 뽑은 3성 카드'),
      three,
      h('div', { class: 'rows' }, row(3), row(2), row(1)),
      s.silver ? h('div', { class: 'disc' }, icons.silver(30), `발견! 은색 티켓 ×${s.silver}`) : null,
      h('div', { class: 'hint' }, '닫기(×)나 상자 바깥을 누르면 다음으로'));
    // 상자 안(3성 카드 목록을 끌어서 넘기기 등)에서는 닫히지 않는다
    ov = openOverlay(app, d, { outside: true, onClose: () => app.go('process', { id, res, snapshot }) });
    return ov;
  }

  return { destroy: () => { clearTimeout(flipTimer); if (sumOv) sumOv.el.remove(); } };
}

// 3성 카드 목록: 끌어서 좌우로 넘기기 (마우스·터치, 화면이 돌아간 상태 포함), 휠도 좌우로
function dragScroll(app, el) {
  let last = null;
  el.addEventListener('pointerdown', (e) => { last = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', (e) => {
    if (!last) return;
    const d = app.view.deltaToStage(e.clientX - last.x, e.clientY - last.y);
    el.scrollLeft -= d.x;
    last = { x: e.clientX, y: e.clientY };
  });
  const end = () => { last = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); el.scrollLeft += e.deltaY + e.deltaX; }, { passive: false });
}

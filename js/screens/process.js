// 뽑기 후 처리 화면: 이번 뽑기로 변화가 생긴 그룹을 하나씩 돌며 결과를 보여 준다.
// 계통수 전체를 그려 두고, 그룹마다 확대해 옮겨 간 뒤 그룹의 카드 배열을 보여 준다.
import { h, icons, cardEl, unknownCard, avgStars, openOverlay, messageBox, n } from '../ui/dom.js';
import { STAR_COLORS, NEED } from '../core/rules.js';
import { shardSegments, groupStats, lineageStats } from '../core/game.js';
import { renderTree, radialLayout } from '../ui/tree.js';
import { particlesAt, bigBurst, sfxFill, sfxFull } from '../ui/fx.js';

// 연출 시간 (기획서 '연출 시간' 표, 잠정). [▶▶▶]는 모두 3분의 1
const T = { move: 600, isNew: 300, fill: 1000, bt: 800, conn: 1000, msg: 1500, pause: 400 };
const MSG_TEXT = { first: '첫 카드 획득!', complete: '그룹 컴플리트!', all5: '모든 카드 5성!' };

export function slotFor(app, L, ci, s, sh, cw) {
  const card = s > 0 ? cardEl(app, L, ci, s, { size: cw, variant: cw < 100 ? 'small' : 'full' }) : unknownCard(cw);
  const status = h('div', { class: 'status' });
  if (s > 0 && L.cards[ci].c < 0) {
    status.append(barEl(s, sh, 0), h('div', { class: 'bartext num' }, s >= 5 ? '' : `${sh}/${NEED[s]}`));
  }
  return { el: h('div', { class: 'slot', style: { width: `${cw}px` } }, card, status), card, status };
}

function barEl(s, from, to) {
  if (s >= 5) return h('div', { class: 'maxtag' }, 'MAX');
  const need = NEED[s];
  return h('div', { class: 'bar' },
    h('i', { class: 'new', style: { width: `${(to / need) * 100}%` } }),
    h('i', { class: 'old', style: { width: `${(from / need) * 100}%` } }));
}

// 그룹 카드 배치: 5장까지 한 줄, 6장부터 두 줄로 폭이 가장 좁게 (홀수면 마지막 칸을 비운다)
export function groupCols(count) {
  return count <= 5 ? count : Math.ceil(count / 2);
}

export function gridCardWidth(app) {
  return Math.min(128, Math.floor((app.view.W - 100 - 9 * 12) / 10));
}

export function processScreen(app, root, { id, res, snapshot }) {
  root.classList.add('process');
  const L = app.L(id), st = app.st(id);
  const disp = { stars: snapshot.stars.slice(), shards: snapshot.shards.slice(), dia: snapshot.dia };
  const W = app.view.W, H = app.view.H;
  const { pos, R } = radialLayout(L);
  const D = 2 * R;
  const tree = renderTree(L, disp, { labels: true, size: D });
  const camera = h('div', { class: 'camera', style: { width: `${D}px`, height: `${D}px` } }, tree.svg);
  const title = h('h2', {});
  const sub = h('div', { class: 'gsub' });
  const grid = h('div', { class: 'groupgrid' });
  const panel = h('div', { class: 'gpanel' }, title, sub, grid);
  const progress = h('div', { class: 'progress num' });
  let mode = 'manual'; // manual | auto | fast
  const bPlay = h('button', { class: 'btn', title: '자동 진행', onclick: (e) => { e.stopPropagation(); setMode(mode === 'auto' ? 'manual' : 'auto'); } }, '▶');
  const bFast = h('button', { class: 'btn', title: '자동 진행 3배속', onclick: (e) => { e.stopPropagation(); setMode(mode === 'fast' ? 'manual' : 'fast'); } }, '▶▶▶');
  const bSkip = h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); skip(); } }, 'SKIP');
  root.append(camera, panel, progress, h('div', { class: 'ctrl' }, bSkip, bPlay, bFast));
  for (const b of [bPlay, bFast, bSkip]) b.addEventListener('pointerup', (e) => e.stopPropagation());

  function setMode(m) {
    mode = m;
    bPlay.classList.toggle('on', m === 'auto');
    bFast.classList.toggle('on', m === 'fast');
    if (m !== 'manual' && waiting) { const r = waiting; waiting = null; r(); }
  }
  const f = () => (mode === 'fast' ? 1 / 3 : 1);

  // ---- 시간 관리: 누르면(수동) 현재 그룹의 연출을 바로 끝낸다
  let hurry = false, dead = false, skipped = false, waiting = null;
  const pending = new Set();
  const wait = (ms) => (hurry || dead ? Promise.resolve() : new Promise((r) => {
    const t = setTimeout(() => { pending.delete(o); r(); }, ms * f());
    const o = { t, r };
    pending.add(o);
  }));
  const flush = () => { pending.forEach((o) => { clearTimeout(o.t); o.r(); }); pending.clear(); };
  const waitTap = () => new Promise((r) => { waiting = r; });
  root.addEventListener('pointerup', () => {
    if (waiting) { const r = waiting; waiting = null; r(); return; }
    hurry = true; flush();
  });

  // ---- 카메라
  const k0 = Math.min(W, H - 40) / D;
  const setCam = (x, y, k, ms) => {
    camera.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none';
    camera.style.transform = `translate(${W / 2 - (x + R) * k}px, ${H / 2 - (y + R) * k}px) scale(${k})`;
  };
  setCam(0, 0, k0, 0);

  const cw = gridCardWidth(app);
  let slots = new Map();
  function renderGroup(gi) {
    const g = L.groups[gi];
    title.textContent = g.n;
    grid.innerHTML = '';
    grid.style.gridTemplateColumns = `repeat(${groupCols(g.cards.length)}, auto)`;
    slots = new Map();
    for (const ci of g.cards) {
      const s = slotFor(app, L, ci, disp.stars[ci], disp.shards[ci], cw);
      slots.set(ci, s);
      grid.append(s.el);
    }
    renderSub(gi);
  }
  function renderSub(gi) {
    const gs = groupStats(L, disp, gi);
    sub.innerHTML = '';
    sub.append(h('span', { class: 'num' }, `카드 ${gs.owned} / ${gs.total}`), avgStars(gs.avg, 18));
    if (gs.complete) sub.append(h('span', { style: { color: '#D99A00', fontWeight: 800 } }, '컴플리트'));
  }
  function replaceCard(ci, s) {
    const slot = slots.get(ci);
    const nc = cardEl(app, L, ci, s, { size: cw, variant: cw < 100 ? 'small' : 'full' });
    slot.card.replaceWith(nc);
    slot.card = nc;
  }
  function tag(ci, text, star, fx = true) {
    const slot = slots.get(ci);
    slot.el.querySelectorAll('.tag').forEach((x) => x.remove());
    const t = h('div', { class: 'tag', style: { color: STAR_COLORS[star].line } }, text);
    slot.el.append(t);
    if (fx && !hurry) particlesAt(root, t, 0.5, 0.5, { colors: [STAR_COLORS[star].line, STAR_COLORS[star].fill, '#FFD35A'], count: 20, spread: 64, size: 10 });
  }
  function burst(ci, star) {
    const slot = slots.get(ci);
    const b = h('div', { class: 'burst', style: { '--bc': STAR_COLORS[star].fill } });
    b.style.setProperty('--bc', STAR_COLORS[star].fill);
    slot.el.prepend(b);
    setTimeout(() => b.remove(), 900);
  }
  function setStatus(ci, nodes) {
    const slot = slots.get(ci);
    slot.status.innerHTML = '';
    slot.status.append(...nodes);
  }
  function bigMsg(text, burstFx) {
    const m = h('div', { class: 'bigmsg', style: { '--d': `${T.msg * f()}ms` } }, text);
    m.style.setProperty('--d', `${T.msg * f()}ms`);
    root.append(m);
    if (burstFx && !hurry) bigBurst(root, W / 2, H / 2, ['#F5B800', '#FFE07A', '#FF9F1C', '#FFFFFF']);
    setTimeout(() => m.remove(), T.msg * f() + 50);
  }

  // ---- 그룹 하나의 연출
  async function animateVisit(v) {
    const news = v.changes.filter((c) => c.isNew);
    const dups = v.changes.filter((c) => !c.conn && (c.gain > 0 || c.dia > 0));
    const ups = v.changes.filter((c) => c.conn && !c.isNew);
    // 새 카드: NEW (연결 카드 획득은 1초)
    if (news.length) {
      for (const c of news) {
        const s = c.conn ? c.s1 : L.cards[c.ci].s;
        disp.stars[c.ci] = s; disp.shards[c.ci] = 0;
        replaceCard(c.ci, s);
        tag(c.ci, 'NEW', s);
        if (!c.conn) setStatus(c.ci, [barEl(s, 0, 0), h('div', { class: 'bartext num' }, s >= 5 ? '' : `0/${NEED[s]}`)]);
      }
      await wait(v.kind === 'chain' ? T.conn : T.isNew);
    }
    // 연결 카드 돌파
    if (ups.length) {
      for (const c of ups) { disp.stars[c.ci] = c.s1; replaceCard(c.ci, c.s1); burst(c.ci, c.s1); tag(c.ci, '돌파!', c.s1); }
      await wait(T.bt);
    }
    // 중복: 조각 막대가 차오르고, 가득 차면 돌파
    if (dups.length) {
      const plans = dups.map((c) => {
        const s = c.isNew ? L.cards[c.ci].s : c.s0;
        const sh = c.isNew ? 0 : c.sh0;
        return { c, segs: shardSegments(s, sh, c.gain) };
      });
      // MAX 카드 중복: 막대 대신 MAX와 다이아몬드
      for (const p of plans) {
        if (!p.segs.length) setStatus(p.c.ci, [h('div', { class: 'maxtag' }, 'MAX', icons.gem(16), `+${n(p.c.dia)}`)]);
      }
      const stages = Math.max(0, ...plans.map((p) => p.segs.length));
      const fillMs = T.fill / Math.max(1, stages);
      for (let j = 0; j < stages; j++) {
        let anyBt = false;
        for (const p of plans) {
          const seg = p.segs[j];
          if (!seg) continue;
          const bar = barEl(seg.star, seg.from, seg.from);
          const txt = h('div', { class: 'bartext num' }, `+${p.c.gain} → ${seg.to}/${seg.need}`);
          setStatus(p.c.ci, [bar, txt]);
          const nb = bar.querySelector('.new');
          p.bar = bar;
          // 시작 폭을 먼저 그린 뒤(강제 리플로) 목표 폭으로 바꿔야 차오르는 애니메이션이 보인다
          void nb.offsetWidth;
          nb.style.transition = `width ${hurry ? 0 : fillMs * f()}ms linear`;
          nb.style.width = `${(seg.to / seg.need) * 100}%`;
          if (seg.breakthrough) anyBt = true;
        }
        if (!hurry) sfxFill(fillMs * f());
        await wait(fillMs);
        if (anyBt) {
          if (!hurry) sfxFull();
          for (const p of plans) {
            const seg = p.segs[j];
            if (!seg || !seg.breakthrough) continue;
            // 게이지 오른쪽 끝에서 입자가 터진다
            if (!hurry && p.bar) particlesAt(root, p.bar, 1, 0.5, { colors: ['#F2C230', '#FFB020', '#3D7BE0', '#FFE680'], count: 20, spread: 56, size: 9 });
            const ns = seg.star + 1;
            disp.stars[p.c.ci] = ns;
            replaceCard(p.c.ci, ns);
            burst(p.c.ci, ns);
            tag(p.c.ci, '돌파!', ns);
            if (ns >= 5) setStatus(p.c.ci, [h('div', { class: 'maxtag' }, 'MAX', p.c.dia ? icons.gem(16) : null, p.c.dia ? `+${n(p.c.dia)}` : null)]);
          }
          await wait(T.bt);
        }
      }
    }
    finishVisit(v);
    for (const m of v.msgs) {
      bigMsg(MSG_TEXT[m], m === 'complete');
      await wait(T.msg);
    }
  }

  // 결과를 확정해 보여 준다 (연출을 건너뛴 경우에도 같은 화면)
  function finishVisit(v) {
    for (const c of v.changes) {
      disp.stars[c.ci] = c.s1; disp.shards[c.ci] = c.sh1;
      const slot = slots.get(c.ci);
      if (!slot) continue;
      replaceCard(c.ci, c.s1);
      if (!slot.el.querySelector('.tag')) {
        if (c.isNew) tag(c.ci, 'NEW', c.s1, false);
        else if (c.s1 > c.s0) tag(c.ci, '돌파!', c.s1, false);
      }
      if (!c.conn) {
        if (c.s1 >= 5) setStatus(c.ci, [h('div', { class: 'maxtag' }, 'MAX', c.dia ? icons.gem(16) : null, c.dia ? `+${n(c.dia)}` : null)]);
        else {
          const sameLevel = c.s1 === (c.isNew ? L.cards[c.ci].s : c.s0);
          const from = sameLevel && !c.isNew ? c.sh0 : 0;
          setStatus(c.ci, [barEl(c.s1, from, c.sh1), h('div', { class: 'bartext num' }, c.gain ? `+${c.gain} → ${c.sh1}/${NEED[c.s1]}` : `${c.sh1}/${NEED[c.s1]}`)]);
        }
      }
    }
    renderSub(v.g);
    tree.update(disp);
  }

  // ---- 순회
  const visits = res.visits;
  async function run() {
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 0; i < visits.length && !skipped && !dead; i++) {
      const v = visits[i];
      hurry = false;
      progress.textContent = `그룹 ${i + 1} / ${visits.length}`;
      panel.classList.remove('show');
      tree.setHighlight(v.g);
      const p = pos[v.g];
      setCam(p.x, p.y, 2.4, T.move * f());
      await wait(T.move * 0.7);
      if (skipped || dead) break;
      renderGroup(v.g);
      panel.classList.add('show');
      await wait(T.move * 0.3);
      await animateVisit(v);
      if (skipped || dead) break;
      if (mode === 'manual') await waitTap();
      else await (hurry = false, wait(T.pause));
    }
    if (!dead) finish();
  }

  function skip() { skipped = true; hurry = true; flush(); if (waiting) { const r = waiting; waiting = null; r(); } }

  let endOv = null;
  function finish() {
    if (dead || endOv) return;
    panel.classList.remove('show');
    tree.setHighlight(-1);
    tree.update(st);
    setCam(0, 0, k0, 500);
    progress.textContent = '';
    const b = res.before, a = lineageStats(L, st);
    const r = res.rewards;
    const row = (k, v) => h('div', { style: { display: 'flex', gap: '20px', alignItems: 'center', margin: '8px 0' } }, h('span', { style: { width: '150px', color: '#6A6A66' } }, k), v);
    const d = h('div', { class: 'dialog' }, h('h2', {}, `${L.name} · 이번 뽑기`),
      h('div', { class: 'body' },
        row('카드', h('span', { class: 'num' }, `${n(b.owned)} → ${n(a.owned)} / ${n(a.total)}장`)),
        row('평균 성급', h('span', { style: { display: 'inline-flex', gap: '12px', alignItems: 'center' } }, avgStars(b.avg, 20), '→', avgStars(a.avg, 20))),
        row('다이아몬드', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.gem(24), `+${n(r.dia)}`)),
        r.pieces ? row('계통 뽑기 조각', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.piece(26), `+${n(r.pieces)}`)) : null,
        r.silver ? row('은색 티켓', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.silver(22), `+${n(r.silver)}`)) : null),
      h('div', { class: 'hint' }, '누르면 뽑기 화면으로 돌아갑니다'));
    endOv = openOverlay(app, d, { tapToClose: true, onClose: () => back() });
  }
  function back() {
    if (dead) return;
    app.go('pull');
    if (res.rewards.lineageComplete) {
      messageBox(app, `계통 컴플리트: ${L.name}`, '새 계통을 여는 티켓을 획득하였습니다. 뽑기 화면에서 사용 가능합니다.');
    }
  }

  if (!visits.length) finish(); else run();
  return { destroy: () => { dead = true; flush(); } };
}

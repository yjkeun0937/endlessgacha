// 뽑기 후 처리 화면: 이번 뽑기로 변화가 생긴 그룹을 하나씩 돌며 결과를 보여 준다.
// 기본(계통수 방식): 계통수 전체를 그려 두고, 그룹(노드)마다 회전·확대해 옮겨 가며 노드 안의 카드로 보여 준다.
//   노드에 도착하면 이전 노드의 내용은 바로 지운다. 그래서 칸 하나에 카드가 들어 있는 노드는 많아야 둘이다.
// v0.8 화면 분할(1·2·4): 칸(lane)마다 계통수와 카메라를 따로 두고, 여러 그룹을 동시에 보여 준다.
//   그룹 사이의 순서는 ‘의존 관계’로 지킨다. 어떤 그룹의 연출은, 그보다 앞선 연출 가운데
//   그 그룹 자신이나 그 아래(자손) 그룹의 연출이 모두 끝난 뒤에만 시작한다(연결 카드가 아래에서 위로 오르므로).
//   서로 다른 가지의 그룹은 동시에 보여 줄 수 있다. 1분할이면 원래 순서와 똑같다.
//   분할은 연출 도중에도 바꿀 수 있다. 모든 칸이 지금 그룹의 연출을 마칠 때까지 기다렸다가 칸을 다시 만든다.
// 개발 도구에서 v0.2의 패널 방식(노드로 간 뒤 카드 화면이 뜸)으로 바꿔 비교할 수 있다(분할 없음).
import { h, icons, cardEl, avgStars, openOverlay, messageBox, n, coinLabel } from '../ui/dom.js';
import { STAR_COLORS, NEED, SMALL_COMPLETE_PIECES } from '../core/rules.js';
import { shardSegments, lineageStats } from '../core/game.js';
import { renderTree, radialLayout } from '../ui/tree.js';
import { buildWorld, makeCamera } from '../ui/world.js';
import { groupContent, barEl, CONTENT_CARD_W } from '../ui/groupview.js';
import { particlesAt, bigBurst, sfxFill, sfxFull, sfxTada } from '../ui/fx.js';

export { groupCols, slotFor } from '../ui/groupview.js';

// 연출 시간 (기획서 '연출 시간' 표, 잠정). [▶▶▶]는 모두 3분의 1
const T = { move: 600, isNew: 300, fill: 1000, bt: 800, conn: 1000, msg: 1500, pause: 400, five: 1000, maxOnly: 1000 };
const MSG_TEXT = { first: '첫 카드 획득!', complete: '그룹 컴플리트!', all5: '모든 카드 5성!' };
export const SPLITS = [1, 2, 4];
const GAP = 4; // 분할 칸 사이 틈(px)

export function gridCardWidth(app) {
  return Math.min(128, Math.floor((app.view.W - 100 - 9 * 12) / 10));
}

// 분할 칸의 위치 (논리 화면 좌표). 나눌 때는 위(진행·버튼 두 줄)와 아래(골드코인) 띠를 비워 칸을 가리지 않게 한다
const BAND_TOP = 136, BAND_BOTTOM = 76;
export function laneRects(k, W, H) {
  if (k !== 2 && k !== 4) return [{ x: 0, y: 0, w: W, h: H }];
  const g = GAP / 2, top = BAND_TOP, bh = H - BAND_TOP - BAND_BOTTOM;
  if (k === 2) return [{ x: 0, y: top, w: W / 2 - g, h: bh }, { x: W / 2 + g, y: top, w: W / 2 - g, h: bh }];
  const w = W / 2 - g, hh = bh / 2 - g;
  return [{ x: 0, y: top, w, h: hh }, { x: W / 2 + g, y: top, w, h: hh },
    { x: 0, y: top + bh / 2 + g, w, h: hh }, { x: W / 2 + g, y: top + bh / 2 + g, w, h: hh }];
}

// 그룹 연출의 의존 관계. visits[j]는 그보다 앞선 visits[i] 가운데 그룹이 visits[j]의 그룹 자신이거나
// 그 자손인 것이 모두 끝나야 시작할 수 있다. 반환: { need[j] = 남은 선행 수, succ[i] = i가 끝나면 풀리는 j들 }
export function visitDeps(L, visits) {
  const G = L.groups.length;
  const kids = Array.from({ length: G }, () => []);
  L.groups.forEach((g, gi) => { if (g.parent >= 0) kids[g.parent].push(gi); });
  const tin = new Int32Array(G), tout = new Int32Array(G);
  let t = 0;
  const stack = [[0, 0]];
  while (stack.length) {
    const top = stack[stack.length - 1];
    const [gi, k] = top;
    if (k === 0) tin[gi] = t++;
    if (k < kids[gi].length) { top[1]++; stack.push([kids[gi][k], 0]); } else { tout[gi] = t++; stack.pop(); }
  }
  const under = (a, b) => tin[b] <= tin[a] && tout[a] <= tout[b]; // a가 b 자신이거나 b의 자손
  const need = new Int32Array(visits.length);
  const succ = visits.map(() => []);
  for (let j = 0; j < visits.length; j++) {
    for (let i = 0; i < j; i++) {
      if (under(visits[i].g, visits[j].g)) { succ[i].push(j); need[j]++; }
    }
  }
  return { need, succ };
}

export function processScreen(app, root, { id, res, snapshot }) {
  root.classList.add('process');
  const L = app.L(id), st = app.st(id);
  const disp = { stars: snapshot.stars.slice(), shards: snapshot.shards.slice(), dia: snapshot.dia };
  const W = app.view.W, H = app.view.H;
  const treeMode = app.save.dev.procView !== 'panel';
  const visits = res.visits;
  const NV = visits.length;

  // 왼쪽 위: 계통 이름 / 그룹 번호 / 다이아 (다이아는 지금 그룹의 변화와 함께 늘어난다)
  const pgName = h('div', { class: 'pg-name' }, L.name);
  const pgCount = h('div', { class: 'pg-count num' });
  const pgDiaNum = h('span', { class: 'num' }, n(disp.dia));
  const pgDia = h('div', { class: 'pg-dia' }, icons.gem(18), pgDiaNum);
  const progress = h('div', { class: 'progress' }, pgName, pgCount, pgDia);
  let started = 0; // 연출을 시작한 그룹 수
  const setProgress = () => { pgCount.textContent = `그룹 ${Math.max(1, started)} / ${NV}`; };
  function addDia(c) {
    if (!c.dia || c.diaShown) return;
    c.diaShown = true;
    disp.dia += c.dia;
    pgDiaNum.textContent = n(disp.dia);
    pgDia.classList.remove('pop'); void pgDia.offsetWidth; pgDia.classList.add('pop');
  }
  // 왼쪽 아래: 지금 골드코인 (시작 화면처럼 소수점 둘째 자리까지, 실시간으로 오른다)
  const coin = coinLabel(app, { precise: true, size: 26 });
  const coinBox = h('div', { class: 'proc-coin' }, coin.el);
  coinBox.addEventListener('pointerup', (e) => e.stopPropagation());

  // ---- 오른쪽 위 버튼. 첫 줄: SKIP · ▶/⏸ · x1 x2 x3, 둘째 줄: 화면 분할 1 · 2 · 4
  // 진행 방식·배속·분할은 저장되어 모든 계통에서 이어진다
  let mode = app.save.procAuto ? 'auto' : 'manual'; // manual | auto
  let speed = [1, 2, 3].includes(app.save.procSpeed) ? app.save.procSpeed : 1;
  const bSkip = h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); skip(); } }, 'SKIP');
  const bPlay = h('button', { class: 'btn play', title: '자동 진행 켜기/끄기', onclick: (e) => { e.stopPropagation(); setMode(mode === 'auto' ? 'manual' : 'auto'); } });
  const bSpeed = [1, 2, 3].map((x) => h('button', { class: 'btn speed', title: `${x}배속`, onclick: (e) => { e.stopPropagation(); setSpeed(x); } }, `x${x}`));
  const ctrl = h('div', { class: 'ctrl' }, bSkip, bPlay, h('span', { class: 'ctrl-sep' }), ...bSpeed);
  const bSplit = SPLITS.map((k) => h('button', {
    class: 'btn splitbtn', title: treeMode ? `화면 ${k}분할` : '패널 방식에서는 화면을 나눌 수 없습니다',
    'aria-label': `화면 ${k}분할`, disabled: !treeMode, onclick: (e) => { e.stopPropagation(); requestSplit(k); },
  }, icons.split(k, 24), h('span', {}, String(k))));
  const ctrl2 = h('div', { class: 'ctrl ctrl2' }, ...bSplit);
  for (const b of [bSkip, bPlay, ...bSpeed, ...bSplit]) b.addEventListener('pointerup', (e) => e.stopPropagation());
  // 가운데 알림(분할 변경 대기·불가). 누르기를 막지 않는다
  const notice = h('div', { class: 'splitnotice' });
  let noticeTimer = 0;
  function showNotice(lines, ms = 0) {
    clearTimeout(noticeTimer);
    notice.innerHTML = '';
    lines.forEach((t, i) => notice.append(h('div', { class: i ? 'sub' : 'main' }, t)));
    notice.classList.add('show');
    if (ms) noticeTimer = setTimeout(hideNotice, ms);
  }
  function hideNotice() { clearTimeout(noticeTimer); notice.classList.remove('show'); }

  function setMode(m, save = true) {
    mode = m;
    if (save) { app.save.procAuto = m === 'auto'; app.persist(); }
    bPlay.innerHTML = '';
    bPlay.append(m === 'auto' ? icons.play(22) : icons.pause(22));
    bPlay.setAttribute('aria-label', m === 'auto' ? '자동 진행 중' : '눌러서 진행');
    bPlay.classList.toggle('on', m === 'auto');
    if (m === 'auto') lanes.forEach(release);
  }
  function setSpeed(x) {
    speed = x;
    app.save.procSpeed = x;
    app.persist();
    bSpeed.forEach((b, i) => b.classList.toggle('on', i + 1 === x));
  }
  const f = () => 1 / speed;

  // ---- 칸(lane): 시간·누르기 상태를 칸마다 따로 가진다. 누르면(수동) 그 칸의 연출을 바로 끝낸다
  let dead = false, skipped = false, finishing = false;
  let pendingN = null; // 바꾸기를 기다리는 분할 수
  let lanes = [];
  function laneBase(el) {
    const lane = { el, hurry: false, pending: new Set(), waiting: null, cur: null, layer: el, running: false };
    lane.wait = (ms) => (lane.hurry || dead ? Promise.resolve() : new Promise((r) => {
      const o = { r };
      o.t = setTimeout(() => { lane.pending.delete(o); r(); }, ms * f());
      lane.pending.add(o);
    }));
    lane.flush = () => { lane.pending.forEach((o) => { clearTimeout(o.t); o.r(); }); lane.pending.clear(); };
    lane.waitTap = () => new Promise((r) => { lane.waiting = r; });
    return lane;
  }
  function release(l) { if (l.waiting) { const r = l.waiting; l.waiting = null; r(); } }
  function hurryLane(l) { l.hurry = true; l.flush(); if (l.cam) l.cam.finish(); }
  // 누르기: 누르기를 기다리는 칸이 있으면 그 칸들을 넘기고, 없으면 연출 중인 칸을 모두 서두른다
  root.addEventListener('pointerup', () => {
    const w = lanes.filter((l) => l.waiting);
    if (w.length) { w.forEach(release); return; }
    lanes.forEach(hurryLane);
  });

  // ---- 무대
  const stageBox = h('div', { class: 'lanes' });
  const cardW = treeMode ? CONTENT_CARD_W : gridCardWidth(app);
  let curN = 1;

  // 계통수 칸 하나 만들기
  function treeLane(rect, split) {
    const el = h('div', { class: `lane${split ? ' multi' : ''}`, style: { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.w}px`, height: `${rect.h}px` } });
    const view = h('div', { class: 'wview' });
    const world = buildWorld(L, disp);
    view.append(world.el);
    el.append(view);
    stageBox.append(el);
    const lane = laneBase(el);
    Object.assign(lane, { rect, split, view, world, contents: new Map(), prev: -1, branch: -1 });
    lane.cam = makeCamera(view, world.el, { onChange: (c) => world.updateFlip(c.rot, false) });
    lane.cam.set(lane.cam.fitBoundsTarget(world.layout.bounds, 0, 0.96));
    lane.prepare = (gi) => {
      if (lane.contents.has(gi)) return lane.contents.get(gi);
      const gc = groupContent(app, L, disp, gi, { cw: cardW });
      lane.contents.set(gi, gc);
      world.setContent(gi, gc.el);
      return gc;
    };
    lane.clear = (gi) => {
      if (!lane.contents.has(gi)) return;
      lane.contents.delete(gi);
      world.setContent(gi, null);
    };
    lane.center = () => ({ x: rect.w / 2, y: rect.h / 2 });
    lane.run = makeRunner(lane);
    return lane;
  }
  function buildLanes(k) {
    for (const l of lanes) { l.flush(); if (l.cam) l.cam.stop(); l.el.remove(); }
    curN = k;
    lanes = laneRects(k, W, H).map((r) => treeLane(r, k > 1));
    markSplit();
  }
  function markSplit() {
    bSplit.forEach((b, i) => {
      b.classList.toggle('on', SPLITS[i] === curN);
      b.classList.toggle('pending', SPLITS[i] === pendingN);
    });
  }

  // 패널 방식(개발 도구): 칸 하나, 계통수 위에 카드 패널이 뜬다
  let tree = null, panel = null, panelBox = null, setPanelCam = null, k0 = 1;
  if (treeMode) {
    root.append(stageBox, progress, ctrl, ctrl2, coinBox, notice);
    // 저장된 분할로 시작한다
    buildLanes(SPLITS.includes(app.save.procSplit) ? app.save.procSplit : 1);
  } else {
    const { R } = radialLayout(L);
    const D = 2 * R;
    tree = renderTree(L, disp, { labels: true, size: D });
    const camera = h('div', { class: 'camera', style: { width: `${D}px`, height: `${D}px` } }, tree.svg);
    panelBox = h('div', {});
    panel = h('div', { class: 'gpanel' }, panelBox);
    root.append(camera, panel, progress, ctrl, ctrl2, coinBox, notice);
    k0 = Math.min(W, H - 40) / D;
    setPanelCam = (x, y, k, ms) => {
      camera.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none';
      camera.style.transform = `translate(${W / 2 - (x + R) * k}px, ${H / 2 - (y + R) * k}px) scale(${k})`;
    };
    setPanelCam(0, 0, k0, 0);
    const pl = laneBase(root);
    pl.center = () => ({ x: W / 2, y: H / 2 });
    pl.run = makeRunner(pl);
    lanes = [pl];
  }
  setMode(mode, false);
  setSpeed(speed);

  // ---- 그룹 하나의 연출 (칸마다 하나씩). lane.cur = 지금 보여 주는 그룹의 groupContent
  function makeRunner(lane) {
    const slots = () => lane.cur.slots;
    function replaceCard(ci, s) {
      const slot = slots().get(ci);
      const nc = cardEl(app, L, ci, s, { size: cardW, variant: cardW < 100 ? 'small' : 'full' });
      slot.card.replaceWith(nc);
      slot.card = nc;
    }
    function tag(ci, text, star, fx = true) {
      const slot = slots().get(ci);
      slot.el.querySelectorAll('.tag').forEach((x) => x.remove());
      const t = h('div', { class: 'tag', style: { color: STAR_COLORS[star].line } }, text);
      slot.el.append(t);
      if (fx && !lane.hurry) particlesAt(lane.layer, t, 0.5, 0.5, { colors: [STAR_COLORS[star].line, STAR_COLORS[star].fill, '#FFD35A'], count: 20, spread: 64, size: 10 });
    }
    function burst(ci, star) {
      const slot = slots().get(ci);
      const b = h('div', { class: 'burst' });
      b.style.setProperty('--bc', STAR_COLORS[star].fill);
      slot.el.prepend(b);
      setTimeout(() => b.remove(), 900);
    }
    function setStatus(ci, nodes) {
      const slot = slots().get(ci);
      slot.status.innerHTML = '';
      slot.status.append(...nodes);
    }
    // 큰 알림(첫 카드·컴플리트·모든 카드 5성)은 그 칸의 가운데에
    function bigMsg(text, burstFx) {
      const m = h('div', { class: `bigmsg${lane.split ? ' small' : ''}` }, text);
      m.style.setProperty('--d', `${T.msg * f()}ms`);
      lane.el.append(m);
      if (burstFx && !lane.hurry) { const c = lane.center(); bigBurst(lane.el, c.x, c.y, ['#F5B800', '#FFE07A', '#FF9F1C', '#FFFFFF']); }
      setTimeout(() => m.remove(), T.msg * f() + 50);
    }
    const maxTag = (dia, blink = false) => h('div', { class: 'maxtag' }, 'MAX',
      dia ? h('span', { class: `mt-dia${blink ? ' blink' : ''}` }, icons.gem(16), `+${n(dia)}`) : null);

    // 돌파로 5성이 되면: '돌파!' 1초(1배속) 뒤 같은 자리에 '5성 달성!' (효과와 함께)
    async function fiveStar(cis) {
      if (!cis.length) return;
      await lane.wait(T.five);
      for (const ci of cis) { tag(ci, '5성 달성!', 5); if (!lane.hurry) burst(ci, 5); }
    }

    async function animateVisit(v) {
      const wait = lane.wait;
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
        await fiveStar(ups.filter((c) => c.s1 >= 5).map((c) => c.ci));
        await wait(T.bt);
      }
      // 중복: 조각 막대가 차오르고, 가득 차면 돌파
      if (dups.length) {
        const plans = dups.map((c) => {
          const s = c.isNew ? L.cards[c.ci].s : c.s0;
          const sh = c.isNew ? 0 : c.sh0;
          return { c, segs: shardSegments(s, sh, c.gain) };
        });
        // 바뀐 카드가 모두 이미 MAX면 다이아 증가만 보이므로, 깜빡이며 잠시(1배속 1초) 머문다
        const maxOnly = !news.length && !ups.length && plans.every((p) => !p.segs.length);
        for (const p of plans) if (!p.segs.length) { setStatus(p.c.ci, [maxTag(p.c.dia, maxOnly)]); addDia(p.c); }
        if (maxOnly) await wait(T.maxOnly);
        const stages = Math.max(0, ...plans.map((p) => p.segs.length));
        const fillMs = T.fill / Math.max(1, stages);
        for (let j = 0; j < stages; j++) {
          let anyBt = false;
          for (const p of plans) {
            const seg = p.segs[j];
            if (!seg) continue;
            const bar = barEl(seg.star, seg.from, seg.from);
            setStatus(p.c.ci, [bar, h('div', { class: 'bartext num' }, `+${p.c.gain} → ${seg.to}/${seg.need}`)]);
            const nb = bar.querySelector('.new');
            p.bar = bar;
            // 시작 폭을 먼저 그린 뒤(강제 리플로) 목표 폭으로 바꿔야 차오르는 애니메이션이 보인다
            void nb.offsetWidth;
            nb.style.transition = `width ${lane.hurry ? 0 : fillMs * f()}ms linear`;
            nb.style.width = `${(seg.to / seg.need) * 100}%`;
            if (seg.breakthrough) anyBt = true;
          }
          if (!lane.hurry) sfxFill(fillMs * f());
          await wait(fillMs);
          if (anyBt) {
            if (!lane.hurry) sfxFull();
            const fives = [];
            for (const p of plans) {
              const seg = p.segs[j];
              if (!seg || !seg.breakthrough) continue;
              if (!lane.hurry && p.bar) particlesAt(lane.layer, p.bar, 1, 0.5, { colors: ['#F2C230', '#FFB020', '#3D7BE0', '#FFE680'], count: 20, spread: 56, size: 9 });
              const ns = seg.star + 1;
              disp.stars[p.c.ci] = ns;
              replaceCard(p.c.ci, ns);
              burst(p.c.ci, ns);
              tag(p.c.ci, '돌파!', ns);
              if (ns >= 5) { setStatus(p.c.ci, [maxTag(p.c.dia)]); addDia(p.c); fives.push(p.c.ci); }
            }
            await fiveStar(fives);
            await wait(T.bt);
          }
        }
      }
      finishVisit(v);
      for (const m of v.msgs) {
        bigMsg(MSG_TEXT[m], m === 'complete' || m === 'first');
        await wait(T.msg);
      }
    }

    // 결과를 확정해 보여 준다 (연출을 건너뛴 경우에도 같은 화면)
    function finishVisit(v) {
      for (const c of v.changes) {
        disp.stars[c.ci] = c.s1; disp.shards[c.ci] = c.sh1;
        addDia(c);
        const slot = slots().get(c.ci);
        if (!slot) continue;
        replaceCard(c.ci, c.s1);
        if (!slot.el.querySelector('.tag')) {
          if (c.isNew) tag(c.ci, 'NEW', c.s1, false);
          else if (c.s1 > c.s0) tag(c.ci, c.s1 >= 5 ? '5성 달성!' : '돌파!', c.s1, false);
        }
        if (!c.conn) {
          if (c.s1 >= 5) setStatus(c.ci, [maxTag(c.dia)]);
          else {
            const sameLevel = c.s1 === (c.isNew ? L.cards[c.ci].s : c.s0);
            const from = sameLevel && !c.isNew ? c.sh0 : 0;
            setStatus(c.ci, [barEl(c.s1, from, c.sh1), h('div', { class: 'bartext num' }, c.gain ? `+${c.gain} → ${c.sh1}/${NEED[c.s1]}` : `${c.sh1}/${NEED[c.s1]}`)]);
          }
        }
      }
      lane.cur.renderSub();
      // 바뀐 카드는 모두 이 그룹의 카드이므로, 모든 칸에서 이 그룹 노드의 색만 다시 칠한다
      if (treeMode) lanes.forEach((l) => l.world.updateGroups(disp, [v.g]));
      else tree.update(disp);
    }
    return { animateVisit };
  }

  // ---- 순서 정하기(계통수 방식): 준비된(선행이 모두 끝난) 그룹 가운데 가장 앞선 것을 고른다.
  // 칸이 여럿이면 그 칸이 직전에 보던 큰 가지(깊이 1 조상)의 그룹을 먼저 골라 카메라 이동을 줄인다
  const { need, succ } = visitDeps(L, visits);
  const taken = new Uint8Array(NV);
  const branchOf = L.groups.map((g, gi) => { let x = gi; while (x >= 0 && L.groups[x].depth > 1) x = L.groups[x].parent; return x; });
  function pick(lane) {
    let best = -1;
    for (let i = 0; i < NV; i++) {
      if (taken[i] || need[i] > 0) continue;
      if (best < 0) { best = i; if (lanes.length === 1) break; }
      if (branchOf[visits[i].g] === lane.branch) { best = i; break; }
    }
    return best;
  }
  const idlers = new Set();
  const idle = () => new Promise((r) => idlers.add(r));
  const notifyIdle = () => { const a = [...idlers]; idlers.clear(); a.forEach((r) => r()); };
  function complete(i) { for (const j of succ[i]) need[j]--; notifyIdle(); }

  async function laneLoop(lane) {
    while (!dead && !skipped && !pendingN) {
      const i = pick(lane);
      if (i < 0) {
        if (started >= NV) return; // 남은 그룹이 없다
        await idle();               // 다른 칸의 연출이 끝나 새 그룹이 풀리기를 기다린다
        continue;
      }
      taken[i] = 1;
      started++;
      setProgress();
      const v = visits[i];
      lane.hurry = false;
      lane.cur = lane.prepare(v.g);
      lane.layer = lane.cur.el;
      lane.branch = branchOf[v.g];
      lane.world.setHighlight(v.g);
      await lane.cam.flyTo(lane.cam.contentTarget(lane.world.layout.pos[v.g], lane.cur.el, 0.88), T.move * f());
      // 도착: 이 칸에서 이전에 보던 노드의 내용은 지운다
      if (lane.prev >= 0 && lane.prev !== v.g) lane.clear(lane.prev);
      lane.prev = v.g;
      if (skipped || dead) break;
      await lane.run.animateVisit(v);
      complete(i);
      if (skipped || dead || pendingN) break; // 분할 바꾸기를 기다리면 누르기를 기다리지 않고 바로 멈춘다
      if (mode === 'manual') await lane.waitTap();
      else { lane.hurry = false; await lane.wait(T.pause); }
    }
  }

  // 칸마다 돌리고, 모두 멈추면(끝났거나 분할 바꾸기) 다음을 정한다
  let running = 0, parkWaiter = null;
  function startLane(l) {
    l.running = true;
    running++;
    laneLoop(l).finally(() => {
      l.running = false;
      running--;
      if (!running && parkWaiter) { const r = parkWaiter; parkWaiter = null; r(); }
    });
  }
  const allParked = () => (running ? new Promise((r) => { parkWaiter = r; }) : Promise.resolve());

  async function runTree() {
    await new Promise((r) => setTimeout(r, 500));
    for (;;) {
      if (dead) return;
      lanes.forEach((l) => { if (!l.running) startLane(l); });
      await allParked();
      if (dead) return;
      if (skipped || started >= NV) break;
      if (pendingN) {
        // 모든 칸이 그룹 사이에서 멈췄다: 칸을 새로 만들고 이어서 보여 준다
        const k = pendingN;
        pendingN = null;
        buildLanes(k);
        hideNotice();
      }
    }
    finish();
  }

  const splitName = (k) => (k === 1 ? '1분할(나누지 않음)' : `${k}분할`);
  // 분할 버튼: 선택은 늘 저장한다(다음 뽑기에도 쓴다). 이번 연출에 바로 쓸 수 있으면 기다렸다가 바꾼다
  function requestSplit(k) {
    if (!treeMode || dead) return;
    app.save.procSplit = k;
    app.persist();
    if (finishing) {
      showNotice(['연출이 끝나서 이번에는 바꿀 수 없습니다', `다음 뽑기부터 ${splitName(k)}로 보여 줍니다`], 2400);
      return;
    }
    if (k === (pendingN || curN)) return;
    if (k === curN) {
      // 기다리던 바꾸기를 취소: 멈춰 있던 칸을 다시 돌린다
      pendingN = null;
      markSplit();
      showNotice(['분할 바꾸기를 취소했습니다'], 1200);
      lanes.forEach((l) => { if (!l.running) startLane(l); });
      return;
    }
    if (started >= NV) {
      showNotice(['마지막 그룹을 보여 주는 중이라 이번에는 바꿀 수 없습니다', `다음 뽑기부터 ${splitName(k)}로 보여 줍니다`], 2400);
      return;
    }
    pendingN = k;
    markSplit();
    const busy = lanes.some((l) => l.running && !l.waiting);
    showNotice([`${splitName(k)}로 바꾸는 중…`, busy ? '지금 보여 주는 그룹의 연출이 끝나면 바뀝니다 (화면을 누르면 빨리 끝납니다)' : '잠시만 기다려 주세요']);
    lanes.forEach(release); // 누르기를 기다리던 칸은 바로 멈춘다
    notifyIdle();           // 할 일이 없어 기다리던 칸도 멈춘다
  }

  // ---- 패널 방식 순회 (분할 없음)
  async function runPanel() {
    const pl = lanes[0];
    const { pos } = radialLayout(L);
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 0; i < NV && !skipped && !dead; i++) {
      const v = visits[i];
      pl.hurry = false;
      started = i + 1;
      setProgress();
      panel.classList.remove('show');
      tree.setHighlight(v.g);
      const p = pos[v.g];
      setPanelCam(p.x, p.y, 2.4, T.move * f());
      await pl.wait(T.move * 0.7);
      if (skipped || dead) break;
      pl.cur = groupContent(app, L, disp, v.g, { cw: cardW });
      pl.layer = root;
      panelBox.innerHTML = '';
      panelBox.append(pl.cur.el);
      panel.classList.add('show');
      await pl.wait(T.move * 0.3);
      await pl.run.animateVisit(v);
      if (skipped || dead) break;
      if (mode === 'manual') await pl.waitTap();
      else { pl.hurry = false; await pl.wait(T.pause); }
    }
    if (!dead) finish();
  }

  function skip() {
    skipped = true;
    pendingN = null;
    hideNotice();
    lanes.forEach((l) => { hurryLane(l); release(l); });
    notifyIdle();
  }

  let endOv = null;
  function finish() {
    if (dead || endOv) return;
    finishing = true;
    pendingN = null;
    hideNotice();
    progress.style.display = 'none';
    if (treeMode) {
      // 여러 칸이면 한 칸으로 모아 계통수 전체를 보여 준다
      if (lanes.length > 1) buildLanes(1);
      const l = lanes[0];
      [...l.contents.keys()].forEach(l.clear);
      l.world.setHighlight(-1);
      l.world.update(st);
      l.cam.flyTo(l.cam.fitBoundsTarget(l.world.layout.bounds, 0, 0.96), 700);
      curN = SPLITS.includes(app.save.procSplit) ? app.save.procSplit : 1; // 버튼에는 다음 뽑기에 쓸 분할을 표시
      markSplit();
    } else {
      panel.classList.remove('show');
      tree.setHighlight(-1);
      tree.update(st);
      setPanelCam(0, 0, k0, 500);
    }
    const b = res.before, a = lineageStats(L, st);
    const r = res.rewards;
    const row = (k, v) => h('div', { style: { display: 'flex', gap: '20px', alignItems: 'center', margin: '8px 0' } }, h('span', { style: { width: '150px', color: '#6A6A66' } }, k), v);
    const d = h('div', { class: 'dialog' }, h('h2', {}, `${L.name}${L.sub ? ` (시작 계통 ${L.sub.name})` : ''} · 이번 뽑기`),
      h('div', { class: 'body' },
        row('카드', h('span', { class: 'num' }, `${n(b.owned)} → ${n(a.owned)} / ${n(a.total)}장`)),
        row('평균 성급', h('span', { style: { display: 'inline-flex', gap: '12px', alignItems: 'center' } }, avgStars(b.avg, 20), '→', avgStars(a.avg, 20))),
        row('다이아몬드', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.gem(24), `+${n(r.dia)}`)),
        r.pieces ? row('계통 뽑기 조각', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.piece(26), `+${n(r.pieces)}`)) : null,
        r.silver ? row('은색 티켓', h('span', { style: { display: 'inline-flex', gap: '8px', alignItems: 'center' } }, icons.silver(22), `+${n(r.silver)}`)) : null),
      h('div', { class: 'hint' }, '누르면 뽑기 화면으로 돌아갑니다'));
    endOv = openOverlay(app, d, { tapToClose: true, onClose: () => back() });
    sfxTada();
  }
  function back() {
    if (dead) return;
    app.go('pull');
    const r = res.rewards;
    if (!r.lineageComplete) return;
    if (r.completeKind === 'start') {
      const full = app.fullL(id);
      messageBox(app, `시작 계통 컴플리트: ${L.sub.name}`,
        `계통 뽑기 조각 ${SMALL_COMPLETE_PIECES}개를 받았습니다. 이제 ‘${full.name}’ 전체(카드 ${n(full.cards.length)}장)로 넓어집니다. 지금까지 모은 카드는 그대로 이어집니다.`);
    } else if (r.completeKind === 'small') {
      messageBox(app, `계통 컴플리트: ${L.name}`, `계통 뽑기 조각 ${SMALL_COMPLETE_PIECES}개를 받았습니다. 뽑기 화면에서 계통 랜덤 추가에 쓸 수 있습니다.`);
    } else {
      messageBox(app, `계통 컴플리트: ${L.name}`, '새 계통을 여는 티켓을 획득하였습니다. 뽑기 화면에서 사용 가능합니다.');
    }
  }

  setProgress();
  if (!NV) finish(); else (treeMode ? runTree() : runPanel());
  return {
    destroy: () => {
      dead = true;
      lanes.forEach((l) => { l.flush(); if (l.cam) l.cam.stop(); release(l); });
      notifyIdle();
      clearTimeout(noticeTimer);
      coin.off();
    },
  };
}

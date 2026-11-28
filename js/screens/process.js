// 뽑기 후 처리 화면: 이번 뽑기로 변화가 생긴 그룹을 하나씩 돌며 결과를 보여 준다.
// 기본(계통수 방식): 계통수 전체를 그려 두고, 그룹(노드)마다 회전·확대해 옮겨 가며 노드 안의 카드로 보여 준다.
//   다음 노드의 내용은 옮겨 가기 전에 미리 만들어 두고, 도착하면 이전 노드의 내용은 바로 지운다.
//   그래서 한때 카드가 들어 있는 노드는 많아야 둘이다(계통 크기와 무관).
// 개발 도구에서 v0.2의 패널 방식(노드로 간 뒤 카드 화면이 뜸)으로 바꿔 비교할 수 있다.
import { h, icons, cardEl, avgStars, openOverlay, messageBox, n, coinLabel } from '../ui/dom.js';
import { STAR_COLORS, NEED } from '../core/rules.js';
import { shardSegments, lineageStats } from '../core/game.js';
import { renderTree, radialLayout } from '../ui/tree.js';
import { buildWorld, makeCamera } from '../ui/world.js';
import { groupContent, barEl, CONTENT_CARD_W } from '../ui/groupview.js';
import { particlesAt, bigBurst, sfxFill, sfxFull, sfxTada } from '../ui/fx.js';

export { groupCols, slotFor } from '../ui/groupview.js';

// 연출 시간 (기획서 '연출 시간' 표, 잠정). [▶▶▶]는 모두 3분의 1
const T = { move: 600, isNew: 300, fill: 1000, bt: 800, conn: 1000, msg: 1500, pause: 400, five: 500, maxOnly: 1000 };
const MSG_TEXT = { first: '첫 카드 획득!', complete: '그룹 컴플리트!', all5: '모든 카드 5성!' };

export function gridCardWidth(app) {
  return Math.min(128, Math.floor((app.view.W - 100 - 9 * 12) / 10));
}

export function processScreen(app, root, { id, res, snapshot }) {
  root.classList.add('process');
  const L = app.L(id), st = app.st(id);
  const disp = { stars: snapshot.stars.slice(), shards: snapshot.shards.slice(), dia: snapshot.dia };
  const W = app.view.W, H = app.view.H;
  const treeMode = app.save.dev.procView !== 'panel';

  // 왼쪽 위: 계통 이름 / 그룹 번호 / 다이아 (다이아는 지금 그룹의 변화와 함께 늘어난다)
  const pgName = h('div', { class: 'pg-name' }, L.name);
  const pgCount = h('div', { class: 'pg-count num' });
  const pgDiaNum = h('span', { class: 'num' }, n(disp.dia));
  const pgDia = h('div', { class: 'pg-dia' }, icons.gem(18), pgDiaNum);
  const progress = h('div', { class: 'progress' }, pgName, pgCount, pgDia);
  const setProgress = (i) => { pgCount.textContent = `그룹 ${i + 1} / ${visits.length}`; };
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
  // 진행: ⏸ = 그룹마다 눌러야 다음으로, ▶ = 자동 진행. 둘 다 배속(x1·x2·x3)과 함께 저장되어 모든 계통에서 이어진다
  let mode = app.save.procAuto ? 'auto' : 'manual'; // manual | auto
  let speed = [1, 2, 3].includes(app.save.procSpeed) ? app.save.procSpeed : 1;
  const bSkip = h('button', { class: 'btn', onclick: (e) => { e.stopPropagation(); skip(); } }, 'SKIP');
  const bPlay = h('button', { class: 'btn play', title: '자동 진행 켜기/끄기', onclick: (e) => { e.stopPropagation(); setMode(mode === 'auto' ? 'manual' : 'auto'); } });
  const bSpeed = [1, 2, 3].map((x) => h('button', { class: 'btn speed', title: `${x}배속`, onclick: (e) => { e.stopPropagation(); setSpeed(x); } }, `x${x}`));
  const ctrl = h('div', { class: 'ctrl' }, bSkip, bPlay, h('span', { class: 'ctrl-sep' }), ...bSpeed);
  for (const b of [bSkip, bPlay, ...bSpeed]) b.addEventListener('pointerup', (e) => e.stopPropagation());

  function setMode(m, save = true) {
    mode = m;
    if (save) { app.save.procAuto = m === 'auto'; app.persist(); }
    bPlay.innerHTML = '';
    bPlay.append(m === 'auto' ? icons.play(22) : icons.pause(22));
    bPlay.setAttribute('aria-label', m === 'auto' ? '자동 진행 중' : '눌러서 진행');
    bPlay.classList.toggle('on', m === 'auto');
    if (m === 'auto' && waiting) { const r = waiting; waiting = null; r(); }
  }
  function setSpeed(x) {
    speed = x;
    app.save.procSpeed = x;
    app.persist();
    bSpeed.forEach((b, i) => b.classList.toggle('on', i + 1 === x));
  }
  setMode(mode, false);
  setSpeed(speed);
  const f = () => 1 / speed;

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
    if (cam) cam.finish();
  });

  // ---- 무대 준비: 계통수 방식 / 패널 방식
  let world = null, cam = null;           // 계통수 방식
  let tree = null, panel = null, panelBox = null, setPanelCam = null, k0 = 1; // 패널 방식
  const contents = new Map();             // gi → groupContent (계통수 방식에서 카드가 들어 있는 노드)
  let cur = null;                         // 지금 보여 주는 그룹의 groupContent
  let layer = root;                       // 입자를 붙일 요소

  if (treeMode) {
    const view = h('div', { class: 'wview' });
    world = buildWorld(L, disp);
    view.append(world.el);
    root.append(view, progress, ctrl, coinBox);
    cam = makeCamera(view, world.el, { onChange: (c) => world.updateFlip(c.rot, false) });
    cam.set(cam.fitBoundsTarget(world.layout.bounds, 0, 0.96));
  } else {
    const { R } = radialLayout(L);
    const D = 2 * R;
    tree = renderTree(L, disp, { labels: true, size: D });
    const camera = h('div', { class: 'camera', style: { width: `${D}px`, height: `${D}px` } }, tree.svg);
    panelBox = h('div', {});
    panel = h('div', { class: 'gpanel' }, panelBox);
    root.append(camera, panel, progress, ctrl, coinBox);
    k0 = Math.min(W, H - 40) / D;
    setPanelCam = (x, y, k, ms) => {
      camera.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none';
      camera.style.transform = `translate(${W / 2 - (x + R) * k}px, ${H / 2 - (y + R) * k}px) scale(${k})`;
    };
    setPanelCam(0, 0, k0, 0);
  }
  const cardW = treeMode ? CONTENT_CARD_W : gridCardWidth(app);

  // 계통수 방식: 노드 안 내용 만들기 / 지우기
  function prepare(gi) {
    if (contents.has(gi)) return contents.get(gi);
    const gc = groupContent(app, L, disp, gi, { cw: cardW });
    contents.set(gi, gc);
    world.setContent(gi, gc.el);
    return gc;
  }
  function clearContent(gi) {
    if (!contents.has(gi)) return;
    contents.delete(gi);
    world.setContent(gi, null);
  }

  // ---- 카드 칸 다루기 (cur의 slots)
  const slots = () => cur.slots;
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
    if (fx && !hurry) particlesAt(layer, t, 0.5, 0.5, { colors: [STAR_COLORS[star].line, STAR_COLORS[star].fill, '#FFD35A'], count: 20, spread: 64, size: 10 });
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
  function bigMsg(text, burstFx) {
    const m = h('div', { class: 'bigmsg' }, text);
    m.style.setProperty('--d', `${T.msg * f()}ms`);
    root.append(m);
    if (burstFx && !hurry) bigBurst(root, W / 2, H / 2, ['#F5B800', '#FFE07A', '#FF9F1C', '#FFFFFF']);
    setTimeout(() => m.remove(), T.msg * f() + 50);
  }
  const maxTag = (dia, blink = false) => h('div', { class: 'maxtag' }, 'MAX',
    dia ? h('span', { class: `mt-dia${blink ? ' blink' : ''}` }, icons.gem(16), `+${n(dia)}`) : null);

  // 돌파로 5성이 되면: '돌파!' 0.5초 뒤 같은 자리에 '5성 달성!' (효과와 함께)
  async function fiveStar(cis) {
    if (!cis.length) return;
    await wait(T.five);
    for (const ci of cis) { tag(ci, '5성 달성!', 5); if (!hurry) burst(ci, 5); }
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
          nb.style.transition = `width ${hurry ? 0 : fillMs * f()}ms linear`;
          nb.style.width = `${(seg.to / seg.need) * 100}%`;
          if (seg.breakthrough) anyBt = true;
        }
        if (!hurry) sfxFill(fillMs * f());
        await wait(fillMs);
        if (anyBt) {
          if (!hurry) sfxFull();
          const fives = [];
          for (const p of plans) {
            const seg = p.segs[j];
            if (!seg || !seg.breakthrough) continue;
            if (!hurry && p.bar) particlesAt(layer, p.bar, 1, 0.5, { colors: ['#F2C230', '#FFB020', '#3D7BE0', '#FFE680'], count: 20, spread: 56, size: 9 });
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
    cur.renderSub();
    if (world) world.update(disp); else tree.update(disp);
  }

  // ---- 순회
  const visits = res.visits;
  async function runTree() {
    await new Promise((r) => setTimeout(r, 500));
    let prev = -1;
    if (visits.length) prepare(visits[0].g);
    for (let i = 0; i < visits.length && !skipped && !dead; i++) {
      const v = visits[i];
      const next = visits[i + 1];
      hurry = false;
      setProgress(i);
      cur = prepare(v.g);
      layer = cur.el;
      world.setHighlight(v.g);
      await cam.flyTo(cam.contentTarget(world.layout.pos[v.g], cur.el, 0.88), T.move * f());
      if (skipped || dead) break;
      // 도착: 이전 노드의 내용은 바로 지우고(다음 노드가 같은 그룹이면 둔다), 다음 노드의 내용을 미리 만든다
      if (prev >= 0 && prev !== v.g && (!next || prev !== next.g)) clearContent(prev);
      if (next && next.g !== v.g) prepare(next.g);
      await animateVisit(v);
      if (skipped || dead) break;
      if (mode === 'manual') await waitTap();
      else await (hurry = false, wait(T.pause));
      prev = v.g;
    }
    if (!dead) finish();
  }

  async function runPanel() {
    const { pos } = radialLayout(L);
    await new Promise((r) => setTimeout(r, 500));
    for (let i = 0; i < visits.length && !skipped && !dead; i++) {
      const v = visits[i];
      hurry = false;
      setProgress(i);
      panel.classList.remove('show');
      tree.setHighlight(v.g);
      const p = pos[v.g];
      setPanelCam(p.x, p.y, 2.4, T.move * f());
      await wait(T.move * 0.7);
      if (skipped || dead) break;
      cur = groupContent(app, L, disp, v.g, { cw: cardW });
      panelBox.innerHTML = '';
      panelBox.append(cur.el);
      panel.classList.add('show');
      await wait(T.move * 0.3);
      await animateVisit(v);
      if (skipped || dead) break;
      if (mode === 'manual') await waitTap();
      else await (hurry = false, wait(T.pause));
    }
    if (!dead) finish();
  }

  function skip() {
    skipped = true; hurry = true; flush();
    if (cam) cam.finish();
    if (waiting) { const r = waiting; waiting = null; r(); }
  }

  let endOv = null;
  function finish() {
    if (dead || endOv) return;
    progress.style.display = 'none';
    if (world) {
      [...contents.keys()].forEach(clearContent);
      world.setHighlight(-1);
      world.update(st);
      cam.flyTo(cam.fitBoundsTarget(world.layout.bounds, 0, 0.96), 700);
    } else {
      panel.classList.remove('show');
      tree.setHighlight(-1);
      tree.update(st);
      setPanelCam(0, 0, k0, 500);
    }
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
    sfxTada();
  }
  function back() {
    if (dead) return;
    app.go('pull');
    if (res.rewards.lineageComplete) {
      messageBox(app, `계통 컴플리트: ${L.name}`, '새 계통을 여는 티켓을 획득하였습니다. 뽑기 화면에서 사용 가능합니다.');
    }
  }

  if (!visits.length) finish(); else (treeMode ? runTree() : runPanel());
  return { destroy: () => { dead = true; flush(); if (cam) cam.stop(); coin.off(); } };
}

// 도감 화면: 왼쪽 계통 목록(아래에 잠긴 계통 버튼), 오른쪽 계통수(이동·확대·회전).
// - 노드 서너 개만 보일 만큼 확대하면, 화면에 보이는 노드의 이름이 카드로 바뀐다(보이는 노드만, 작은 캐시)
// - 노드를 누르면 그 노드가 바로 서서 화면을 채우도록 회전·확대해 옮겨 간다
// - 얻은 카드를 누르면 아래에 글 팝업과 다이아몬드 변환 창
// 조작: 터치 — 한 손가락 이동, 두 손가락 확대·회전 / 마우스 — 왼쪽 끌기 이동, 오른쪽 끌기 회전,
//       양쪽 버튼 끌기·휠 확대
import { h, icons, cardEl, avgStars, openOverlay, dialog, n } from '../ui/dom.js';
import { STAR_COLORS, NEED } from '../core/rules.js';
import { groupStats, convertUnit, maxConvert, shardsTo5, convertDiamonds, shardSegments, lineageStats, allTo5, convertAllTo5 } from '../core/game.js';
import { bigBurst, sfxTada } from '../ui/fx.js';
import { buildWorld, makeCamera, NODE } from '../ui/world.js';
import { groupContent } from '../ui/groupview.js';
import { offsetInStage } from '../ui/tree.js';
import { topbar, lineageList } from './common.js';
import { lineageStatsEl } from '../ui/lininfo.js';
import { phaseNote } from './startpick.js';
import { lockedWindow } from './open.js';

const LOD_SHOW = 0.28;   // 노드 폭이 화면 폭의 이 비율 이상이면 카드로
const CACHE_MAX = 24;    // 만들어 둔 노드 내용을 이만큼까지 재사용

export function bookScreen(app, root) {
  const tb = topbar(app);
  const right = h('div', { class: 'rightpanel' });
  const lockedBtn = h('button', { class: 'lockedbtn' });
  const footer = h('div', { class: 'addbtns' }, lockedBtn);
  const renderLocked = () => {
    lockedBtn.innerHTML = '';
    lockedBtn.append(h('div', { class: 't' }, '잠긴 계통'), h('div', { class: 'c num' }, `${app.lockedIds().length}개`));
  };
  lockedBtn.addEventListener('click', () => lockedWindow(app));
  renderLocked();
  const list = lineageList(app, 'book', { onSelect: () => show(), footer });
  root.append(tb.el, h('div', { class: 'split' }, list.el, right));

  let cleanup = () => {};
  function show() {
    cleanup();
    right.innerHTML = '';
    cleanup = mountLineage(app, right, app.save.selected, () => list.refresh());
  }
  show();
  return { destroy: () => { cleanup(); tb.off(); } };
}

function mountLineage(app, right, id, onDiaChange) {
  const L = app.L(id), st = app.st(id);
  const view = h('div', { class: 'bookview' });
  const world = buildWorld(L, st);
  view.append(world.el);
  const head = h('div', { class: 'bookhead' });
  const inspectBox = h('div', {});
  const touch = app.view.mobile;
  const hint = h('div', { class: 'bookhint' }, touch
    ? '한 손가락: 이동 · 두 손가락: 확대·회전 · 그룹을 누르면 그 그룹으로'
    : '왼쪽 끌기: 이동 · 휠/양쪽 버튼 끌기: 확대 · 오른쪽 버튼 끌기: 회전 · 그룹을 누르면 그 그룹으로');
  const ctl = h('div', { class: 'bookctl' });
  // 왼쪽 위 ‘계통 정보’: 누르면 위에서 상자가 내려오고, 버튼은 상자 바로 아래로 따라 내려간다
  const info = infoDrop(app, id, L, st);
  // 오른쪽 위 ‘모든 카드 5성 돌파’: 모은 다이아로 모든 카드를 5성으로 만들 수 있을 때만 보인다
  const fiveCost = h('span', { class: 'gemc num' });
  const fiveBtn = h('button', { class: 'btn allfive', onclick: () => allFive() }, '모든 카드 5성 돌파', fiveCost);
  const updateAllFive = () => {
    const a = allTo5(L, st);
    fiveBtn.style.display = a.possible ? '' : 'none';
    fiveCost.innerHTML = '';
    fiveCost.append(icons.gem(16), n(a.cost));
  };
  updateAllFive();
  const diaChanged = () => { onDiaChange(); info.refresh(); updateAllFive(); };
  right.append(view, head, hint, ctl, inspectBox, fiveBtn, info.el);

  // ---- 카메라와 보이는 노드만 카드로 바꾸기
  const cache = new Map();      // gi → groupContent (최근 사용 순)
  const attached = new Set();
  let lodQueued = false;
  const cam = makeCamera(view, world.el, {
    onChange: (c) => {
      world.updateFlip(c.rot, true);
      if (!lodQueued) { lodQueued = true; requestAnimationFrame(updateLOD); }
    },
  });
  const fitAll = () => cam.fitBoundsTarget(world.layout.bounds, 0, 0.96);
  const limits = () => {
    const { w, h: hh } = cam.size();
    const kFit = fitAll().k;
    const kNode = Math.min(w / NODE.W, hh / NODE.H);
    return { kMin: kFit * 0.5, kMax: kNode * 1.7 };
  };

  function contentFor(gi) {
    if (cache.has(gi)) { const gc = cache.get(gi); cache.delete(gi); cache.set(gi, gc); return gc; }
    const gc = groupContent(app, L, st, gi);
    cache.set(gi, gc);
    if (cache.size > CACHE_MAX) {
      for (const k of cache.keys()) { if (!attached.has(k)) { cache.delete(k); break; } }
    }
    return gc;
  }
  function updateLOD() {
    lodQueued = false;
    const { w, h: hh } = cam.size();
    const k = cam.cam.k;
    const want = new Set();
    if (pinned >= 0) want.add(pinned); // 누른 노드는 옮겨 가는 동안만 카드로 고정 (도착 뒤에는 확대 정도로 판단)
    if (NODE.W * k >= w * LOD_SHOW) {
      const pad = (Math.hypot(NODE.W, NODE.H) / 2) * k;
      world.layout.pos.forEach((p, gi) => {
        const s = cam.toScreen(p.x, p.y);
        if (s.x > -pad && s.x < w + pad && s.y > -pad && s.y < hh + pad) want.add(gi);
      });
    }
    for (const gi of [...attached]) if (!want.has(gi)) { world.setContent(gi, null); attached.delete(gi); }
    for (const gi of want) if (!attached.has(gi)) { world.setContent(gi, contentFor(gi).el); attached.add(gi); }
    // 새로 붙인 내용의 뒤집힘을 맞춘다
    world.nodes.forEach((nd) => { nd.flipContent = undefined; });
    world.updateFlip(cam.cam.rot, true);
  }
  function refreshGroups(gis) {
    for (const gi of gis) {
      cache.delete(gi);
      if (attached.has(gi)) { world.setContent(gi, null); attached.delete(gi); }
    }
    world.update(st);
    updateLOD();
  }

  // ---- 노드로 가기, 머리줄
  let focused = -1, pinned = -1;
  function focus(gi) {
    focused = gi;
    pinned = gi;
    // 옮겨 가기 전에 그 노드의 내용을 먼저 만들어 두고, 그 크기에 맞춰 화면을 채운다
    if (!attached.has(gi)) { world.setContent(gi, contentFor(gi).el); attached.add(gi); }
    world.updateFlip(cam.cam.rot, true);
    const target = cam.contentTarget(world.layout.pos[gi], world.contentOf(gi), 0.86);
    cam.flyTo(target, 750).then(() => { pinned = -1; updateLOD(); });
    world.setHighlight(gi);
    renderHead();
  }
  function renderHead() {
    head.innerHTML = '';
    if (focused < 0) return;
    const g = L.groups[focused];
    const gs = groupStats(L, st, focused);
    head.append(h('span', { class: 'gname' }, g.n), avgStars(gs.avg, 18),
      h('span', { class: 'num', style: { fontSize: '17px', color: '#6A6A66' } }, `카드 ${gs.owned} / ${gs.total}`));
    if (g.parent >= 0) head.append(h('button', { class: 'btn small', onclick: () => focus(g.parent) }, `↑ 상위 그룹: ${L.groups[g.parent].n}`));
  }
  const center = () => { const { w, h: hh } = cam.size(); return { x: w / 2, y: hh / 2 }; };
  const turn = (deg) => { const c = center(); cam.rotateAt(c.x, c.y, (deg * Math.PI) / 180); };
  ctl.append(
    h('button', { class: 'btn', title: '왼쪽으로 돌리기', onclick: () => turn(-15) }, '⟲'),
    h('button', { class: 'btn', title: '오른쪽으로 돌리기', onclick: () => turn(15) }, '⟳'),
    h('button', { class: 'btn', title: '회전 처음으로', onclick: () => cam.flyTo({ ...cam.cam, rot: 0 }, 400) }, 'N'),
    h('button', { class: 'btn', title: '전체 보기', onclick: () => { focused = -1; world.setHighlight(-1); renderHead(); closeInspect(); cam.flyTo(fitAll(), 600); } }, icons.full(22)));
  // 끌거나 돌려서 누른 노드가 화면 밖으로 나가면 고정을 푼다
  const releaseFocus = () => {
    if (focused < 0) return;
    const p = world.layout.pos[focused];
    const s = cam.toScreen(p.x, p.y);
    const { w, h: hh } = cam.size();
    if (s.x < 0 || s.x > w || s.y < 0 || s.y > hh) { focused = -1; world.setHighlight(-1); renderHead(); }
  };

  // ---- 입력: 끌기·핀치·휠·오른쪽 버튼 회전·양쪽 버튼 확대, 누르기
  const local = (e) => {
    const p = app.view.toStage(e.clientX, e.clientY);
    const o = offsetInStage(view);
    return { x: p.x - o.x, y: p.y - o.y };
  };
  const pts = new Map();
  let moved = 0, lastMouse = null;
  view.addEventListener('contextmenu', (e) => e.preventDefault());
  view.addEventListener('pointerdown', (e) => {
    view.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, local(e));
    moved = 0;
    lastMouse = local(e);
    cam.stop();
    view.classList.add('dragging');
  });
  view.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = local(e);
    const { kMin, kMax } = limits();
    if (e.pointerType !== 'mouse') {
      const prev = new Map(pts);
      pts.set(e.pointerId, p);
      if (pts.size >= 2) {
        const ids = [...pts.keys()].slice(0, 2);
        cam.pinch(prev.get(ids[0]), prev.get(ids[1]), pts.get(ids[0]), pts.get(ids[1]), kMin, kMax);
        moved += 20;
      } else {
        const q = prev.get(e.pointerId);
        cam.pan(p.x - q.x, p.y - q.y);
        moved += Math.abs(p.x - q.x) + Math.abs(p.y - q.y);
      }
      return;
    }
    const q = lastMouse;
    lastMouse = p;
    const dx = p.x - q.x, dy = p.y - q.y;
    moved += Math.abs(dx) + Math.abs(dy);
    const c = center();
    if (e.buttons === 1) cam.pan(dx, dy);
    else if (e.buttons === 2) {
      // 화면 가운데를 중심으로, 누른 점이 도는 각도만큼 돌린다
      const a0 = Math.atan2(q.y - c.y, q.x - c.x), a1 = Math.atan2(p.y - c.y, p.x - c.x);
      let da = a1 - a0;
      if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
      cam.rotateAt(c.x, c.y, da);
    } else if (e.buttons === 3) cam.zoomAt(c.x, c.y, Math.exp(-dy * 0.006), kMin, kMax);
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (!pts.size) { view.classList.remove('dragging'); releaseFocus(); }
    if (e.type !== 'pointerup' || moved >= 8 || e.button > 0) return;
    const hit = document.elementsFromPoint(e.clientX, e.clientY);
    const slot = hit.map((x) => x.closest && x.closest('.slot')).find(Boolean);
    if (slot) { const ci = Number(slot.dataset.ci); if (st.stars[ci] > 0) inspect(ci); return; }
    const node = hit.map((x) => x.closest && x.closest('.tnode')).find(Boolean);
    if (node) focus(Number(node.dataset.g));
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
  view.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    const { kMin, kMax } = limits();
    cam.zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015), kMin, kMax);
  }, { passive: false });

  // ---- 카드 누르기: 글 팝업 + 변환 창
  let inspected = -1;
  function closeInspect() {
    inspectBox.innerHTML = '';
    inspected = -1;
    view.querySelectorAll('.slot .card').forEach((x) => { x.style.outline = ''; });
  }
  function markInspected() {
    view.querySelectorAll('.slot').forEach((x) => {
      const card = x.querySelector('.card');
      if (card) { card.style.outline = Number(x.dataset.ci) === inspected ? '6px solid #3D6BE0' : ''; card.style.outlineOffset = '4px'; }
    });
  }
  function inspect(ci) {
    inspectBox.innerHTML = '';
    inspected = ci;
    markInspected();
    const c = L.cards[ci];
    const s = st.stars[ci];
    const col = STAR_COLORS[s];
    // 팝업 글: 3성 미만 요약, 3성 상세 일부, 4성 이상 전체
    const lines = s >= 4 ? c.t : s >= 3 ? c.t.slice(0, 2) : c.t.slice(0, 1);
    const lvl = s >= 4 ? '모든 내용' : s >= 3 ? '요약 + 상세 일부' : '요약';
    const pop = h('div', { class: 'popup' },
      h('h3', {}, `${c.n} · ${c.e}`, h('span', { class: 'lvl' }, `${s}성: ${lvl}`)),
      ...lines.filter(Boolean).map((t) => h('div', {}, t)),
      s < 4 ? h('div', { style: { color: '#888', fontSize: '15px', marginTop: '6px' } }, s < 3 ? '3성이 되면 상세 내용이 더 보입니다.' : '4성이 되면 모든 내용이 보입니다.') : null,
      h('div', { class: 'src' }, '출처: 그림 임시(자체 제작) · 글 데이터로 자동 생성 · 개 품종 이름과 분류 FCI'));
    pop.style.setProperty('--c-line', col.line);
    pop.style.setProperty('--c-tint', col.tint);
    const panel = h('div', { class: 'inspect' }, pop);
    if (c.c >= 0) {
      panel.append(h('div', { class: 'convert', style: { borderColor: '#CFCFC9', background: '#F6F6F2' } },
        h('div', { style: { fontWeight: 800 } }, '연결 카드'),
        h('div', { class: 'why' }, '연결 카드는 하위 그룹의 평균 성급으로 오르며 다이아몬드로 변환할 수 없습니다.'),
        h('div', { class: 'row' }, h('button', { class: 'btn small primary', onclick: () => { closeInspect(); focus(c.c); } }, `↓ 하위 그룹: ${L.groups[c.c].n}`))));
    } else {
      panel.append(convertPanel(ci));
    }
    panel.append(h('button', { class: 'btn icon', style: { alignSelf: 'flex-start' }, title: '닫기', onclick: closeInspect }, '×'));
    inspectBox.append(panel);
  }

  function convertPanel(ci) {
    const unit = convertUnit(L, ci);
    const s = st.stars[ci];
    const box = h('div', { class: 'convert' });
    const max = maxConvert(L, st, ci);
    let amt = max > 0 ? unit : 0;
    const amtEl = h('div', { class: 'amt num' });
    const resEl = h('div', { class: 'num', style: { fontWeight: 700 } });
    const prevEl = h('div', { style: { marginTop: '8px' } });
    const go = h('button', { class: 'btn small solid', style: { marginLeft: 'auto' } }, '변환');
    const minus = h('button', { class: 'btn small icon', style: { width: '44px' } }, '−');
    const plus = h('button', { class: 'btn small icon', style: { width: '44px' } }, '+');
    const maxB = h('button', { class: 'btn small' }, '최대');
    const draw = () => {
      amtEl.textContent = n(amt);
      resEl.textContent = `→ 조각 +${n(amt / unit || 0)}`;
      prevEl.innerHTML = '';
      if (s < 5) {
        const segs = shardSegments(s, st.shards[ci], amt / unit);
        const last = segs[segs.length - 1];
        const endStar = segs.filter((x) => x.breakthrough).length + s;
        const after = endStar >= 5 ? h('span', { class: 'maxtag' }, '5성 MAX') :
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
            h('span', {}, `변환 뒤 ${endStar}성`),
            h('div', { class: 'bar', style: { width: '200px' } },
              h('i', { class: 'new', style: { width: `${((last && last.star === endStar ? last.to : st.shards[ci]) / NEED[endStar]) * 100}%` } }),
              h('i', { class: 'old', style: { width: `${(endStar === s ? st.shards[ci] / NEED[s] : 0) * 100}%` } })),
            h('span', { class: 'bartext num' }, `${last && last.star === endStar ? last.to : st.shards[ci]}/${NEED[endStar]}`));
        prevEl.append(after);
      }
      minus.disabled = amt <= unit;
      plus.disabled = amt + unit > max;
      maxB.disabled = amt >= max;
      go.disabled = amt <= 0;
    };
    minus.onclick = () => { amt = Math.max(unit, amt - unit); draw(); };
    plus.onclick = () => { amt = Math.min(max, amt + unit); draw(); };
    maxB.onclick = () => { amt = max; draw(); };
    go.onclick = async () => {
      const r = convertDiamonds(L, st, ci, amt);
      if (!r) return;
      app.persistLin(id);
      diaChanged();
      // 바뀐 그룹(카드의 그룹, 성급이 오른 연결 카드의 그룹)의 내용을 다시 만든다
      refreshGroups([L.cards[ci].g, ...r.upgrades.map((u) => L.cards[u.ci].g)]);
      renderHead();
      inspect(ci);
      // 도감에서도 돌파 연출
      if (r.s1 > r.s0) {
        const gc = cache.get(L.cards[ci].g);
        const slot = gc && gc.slots.get(ci);
        if (slot) {
          const b = h('div', { class: 'burst' });
          b.style.setProperty('--bc', STAR_COLORS[r.s1].fill);
          slot.el.prepend(b);
          slot.el.append(h('div', { class: 'tag', style: { color: STAR_COLORS[r.s1].line } }, '돌파!'));
        }
      }
      for (const u of r.upgrades) await connMessage(u);
    };
    box.append(
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } }, h('b', {}, '변환'),
        h('span', { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: '6px' }, class: 'num' }, '보유', icons.gem(18), n(st.dia), ' · 5성까지', icons.gem(18), n(shardsTo5(st, ci) * unit))),
    );
    if (s >= 5) box.append(h('div', { class: 'why' }, '5성(MAX) 카드는 변환할 수 없습니다.'));
    else if (max <= 0) box.append(h('div', { class: 'why' }, `다이아몬드가 모자랍니다. 이 카드는 ${n(unit)}개 단위로 조각 1개가 됩니다.`));
    else {
      box.append(h('div', { class: 'row' }, minus, amtEl, plus, maxB, resEl), prevEl, h('div', { class: 'row' },
        h('span', { class: 'why', style: { marginTop: 0 } }, `태생 ${L.cards[ci].s}성: ${n(unit)}개 = 조각 1개`), go));
      draw();
    }
    return box;
  }

  function connMessage(u) {
    return new Promise((resolve) => {
      const c = L.cards[u.ci];
      const d = h('div', { class: 'dialog' }, h('div', { class: 'msgcard' },
        cardEl(app, L, u.ci, u.to, { size: 150 }),
        h('div', { style: { fontSize: '26px', fontWeight: 700, maxWidth: '520px', lineHeight: 1.4 } }, `‘${c.n}’ 연결 카드가 ${u.to}성이 되었다`)),
      h('div', { class: 'hint' }, '아무 곳이나 누르면 닫힙니다'));
      openOverlay(app, d, { tapToClose: true, onClose: resolve });
    });
  }

  // ---- 모든 카드 5성 돌파 → 오른쪽 패널 가운데에 ‘모든 카드 5성 달성!’ (누르면 닫힌다)
  async function allFive() {
    const a = allTo5(L, st);
    if (!a.possible) return;
    const ok = await dialog(app, '모든 카드 5성 돌파',
      h('div', { style: { fontSize: '20px', lineHeight: 1.6 } },
        h('div', {}, `5성이 아닌 카드 ${n(a.left)}장을 다이아몬드로 모두 5성까지 돌파합니다.`),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px' } }, icons.gem(22),
          h('span', { class: 'num' }, `${n(st.dia)} → ${n(st.dia - a.cost)} (−${n(a.cost)})`))),
      [{ label: '취소', value: false }, { label: '돌파', value: true, cls: 'solid' }]);
    if (!ok || !convertAllTo5(L, st)) return;
    app.persistLin(id);
    closeInspect();
    refreshGroups(L.groups.map((_, gi) => gi));
    renderHead();
    diaChanged();
    const layer = h('div', { class: 'five-layer' },
      h('div', { class: 'five-msg' }, '모든 카드 5성 달성!', h('span', { class: 'hint' }, '화면을 누르면 닫힙니다')));
    layer.addEventListener('click', (e) => { e.stopPropagation(); layer.remove(); });
    right.append(layer);
    const cx = right.clientWidth / 2, cy = right.clientHeight / 2;
    const colors = ['#F07800', '#FFC07A', '#FFE07A', '#FFFFFF'];
    bigBurst(layer, cx, cy, colors, 1);
    setTimeout(() => { if (layer.isConnected) bigBurst(layer, cx, cy, colors, 1); }, 450);
    sfxTada();
  }

  // 처음: 전체가 보이게 (레이아웃이 잡힌 뒤)
  requestAnimationFrame(() => cam.set(fitAll()));
  return () => { cam.stop(); info.destroy(); };
}

// 계통 이름 옆 달성 표시: ‘#컴플리트’(카드를 모두 모음) + 성급 표시 하나(모든 카드 3성 이상 / 4성 이상 / 5성).
// 모든 카드 = 연결 카드를 포함한 계통의 모든 카드. 못 얻은 카드는 0성으로 센다
function achievements(L, st) {
  const s = lineageStats(L, st);
  const tag = (text, line, tint) => {
    const t = h('span', { class: 'achv' }, text);
    t.style.setProperty('--c-line', line);
    t.style.setProperty('--c-tint', tint);
    return t;
  };
  const out = [];
  if (s.allComplete) out.push(tag('#컴플리트', '#B8901A', '#FBF3D6'));
  let min = 5;
  for (const x of st.stars) if (x < min) min = x;
  const k = min >= 5 ? 5 : min >= 4 ? 4 : min >= 3 ? 3 : 0;
  const text = { 5: '#모든 카드 5성 달성!', 4: '#모든 카드 4성 이상', 3: '#모든 카드 3성 이상' }[k];
  if (text) out.push(tag(text, STAR_COLORS[k].line, STAR_COLORS[k].tint));
  return out;
}

// ---- 계통 정보 상자: 뽑기 화면 오른쪽 패널의 내용 + 도감 전용 안내 글. 글의 양에 따라 높이가 바뀐다
function infoDrop(app, id, L, st) {
  const body = h('div', { class: 'ib-body' });
  const box = h('div', { class: 'infobox', 'aria-hidden': 'true' }, body);
  const btn = h('button', { class: 'btn small infobtn', 'aria-expanded': 'false' });
  const wrap = h('div', { class: 'infodrop' }, box, btn);
  let open = false;
  function render() {
    body.innerHTML = '';
    body.append(
      h('div', { class: 'ttl' }, h('h2', {}, L.name), ...achievements(L, st)),
      phaseNote(app, id),
      h('div', { class: 'desc' }, L.desc),
      L.flavor ? h('div', { class: 'flavor' }, L.flavor) : null,
      L.book ? h('div', { class: 'bookguide' }, h('b', {}, '도감 안내'), L.book) : null,
      lineageStatsEl(L, st, { compact: true }));
  }
  // 닫혀 있으면 상자 높이만큼 위로 올려 버튼만 보이게 한다
  function place(animate) {
    wrap.style.transition = animate ? 'transform 320ms cubic-bezier(.2,.8,.2,1)' : 'none';
    wrap.style.transform = open ? 'translateY(0)' : `translateY(${-box.offsetHeight}px)`;
    box.style.visibility = open || animate ? 'visible' : 'hidden';
    btn.textContent = open ? '계통 정보▲' : '계통 정보▼';
    btn.setAttribute('aria-expanded', String(open));
    box.setAttribute('aria-hidden', String(!open));
  }
  let anim = false;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!open) {
      // 내용을 새로 그린 뒤(지금 수치) 그 높이만큼 위에서 시작해 내려온다
      render();
      wrap.style.transition = 'none';
      wrap.style.transform = `translateY(${-box.offsetHeight}px)`;
      box.style.visibility = 'visible';
      void wrap.offsetHeight;
    }
    open = !open;
    anim = true;
    place(true);
  });
  wrap.addEventListener('transitionend', (e) => {
    if (e.target !== wrap) return;
    anim = false;
    if (!open) box.style.visibility = 'hidden';
  });
  // 닫혀 있을 때 상자 크기가 바뀌면(글꼴 로딩, 창 크기) 닫힌 위치를 다시 맞춘다
  const ro = new ResizeObserver(() => { if (!open && !anim) place(false); });
  ro.observe(box);
  render();
  place(false);
  return {
    el: wrap,
    refresh: () => { if (open) render(); },
    destroy: () => ro.disconnect(),
  };
}

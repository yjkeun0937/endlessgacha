// 계통수: 시조 그룹을 가운데 두고 계층마다 바깥 고리로 펼치는 방사형 트리.
// 그룹이 마디, 부모·자식 관계가 선이다. 마디 바탕색 = 그룹 평균 성급(버림), 테두리 = 컴플리트(은색 → 금색).
import { STAR_COLORS } from '../core/rules.js';
import { groupStats } from '../core/game.js';

const NS = 'http://www.w3.org/2000/svg';
const RADII = [0, 330, 600, 830, 1040, 1230];
const NODE_R = [40, 28, 21, 17, 15, 14];
export const BORDER = { silver: '#B3B9C3', gold: '#E0A800' };

const layoutCache = new WeakMap();

export function radialLayout(L) {
  if (layoutCache.has(L)) return layoutCache.get(L);
  const G = L.groups.length;
  const weight = new Array(G).fill(0);
  const visit = (g) => {
    const ch = L.groups[g].children;
    // 하위가 작은 가지도 자리를 얻도록, 자식이 있는 마디에는 1을 더한다
    weight[g] = ch.length ? ch.reduce((s, c) => s + visit(c), 0) + 1 : 1;
    return weight[g];
  };
  visit(0);
  const ang = new Array(G).fill(0);
  const assign = (g, a0, a1) => {
    ang[g] = (a0 + a1) / 2;
    let a = a0;
    for (const c of L.groups[g].children) {
      const span = ((a1 - a0) * weight[c]) / weight[g];
      assign(c, a, a + span);
      a += span;
    }
  };
  assign(0, -Math.PI / 2, Math.PI * 1.5);
  const pos = L.groups.map((g, gi) => {
    const r = RADII[Math.min(g.depth, RADII.length - 1)];
    return { x: r * Math.cos(ang[gi]), y: r * Math.sin(ang[gi]), a: ang[gi], r, nr: NODE_R[Math.min(g.depth, 5)] };
  });
  const R = RADII[Math.min(L.maxDepth, RADII.length - 1)] + 300;
  const out = { pos, R };
  layoutCache.set(L, out);
  return out;
}

const el = (tag, attrs) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

export function nodeColors(L, st, gi) {
  const s = groupStats(L, st, gi);
  const tier = Math.max(1, Math.min(5, s.avgFloor));
  return { fill: STAR_COLORS[tier].fill, line: STAR_COLORS[tier].line, border: s.complete ? BORDER.gold : BORDER.silver, stats: s };
}

// 반환: { svg, R, pos, update(st), setHighlight(gi) }
export function renderTree(L, st, { labels = true, size } = {}) {
  const { pos, R } = radialLayout(L);
  const D = 2 * R;
  const svg = el('svg', { class: 'tree', viewBox: `${-R} ${-R} ${D} ${D}`, width: size || D, height: size || D });
  const links = el('g', { fill: 'none', stroke: '#B9B9B2', 'stroke-width': 3 });
  const nodes = el('g', {});
  svg.append(links, nodes);
  L.groups.forEach((g, gi) => {
    if (g.parent < 0) return;
    const p = pos[g.parent], c = pos[gi];
    const mr = (p.r + c.r) / 2;
    const c1 = { x: mr * Math.cos(p.a), y: mr * Math.sin(p.a) };
    const c2 = { x: mr * Math.cos(c.a), y: mr * Math.sin(c.a) };
    if (g.parent === 0) { c1.x = p.x; c1.y = p.y; }
    links.append(el('path', { d: `M${p.x} ${p.y}C${c1.x} ${c1.y} ${c2.x} ${c2.y} ${c.x} ${c.y}` }));
  });
  const circles = [];
  L.groups.forEach((g, gi) => {
    const p = pos[gi];
    const grp = el('g', { class: 'node', 'data-g': gi });
    const ring = el('circle', { cx: p.x, cy: p.y, r: p.nr + 9, fill: 'none', stroke: 'transparent', 'stroke-width': 6 });
    const c = el('circle', { class: 'n', cx: p.x, cy: p.y, r: p.nr, 'stroke-width': 5 });
    grp.append(ring, c);
    if (labels) {
      const fs = g.depth === 0 ? 28 : g.depth === 1 ? 24 : 19;
      let t;
      if (g.depth === 0) {
        t = el('text', { x: p.x, y: p.y + p.nr + fs + 4, 'text-anchor': 'middle', 'font-size': fs, 'font-weight': 700 });
      } else {
        let deg = (p.a * 180) / Math.PI;
        const flip = Math.cos(p.a) < 0;
        const rr = p.r + p.nr + 10;
        const x = rr * Math.cos(p.a), y = rr * Math.sin(p.a);
        if (flip) deg += 180;
        t = el('text', { x, y, 'text-anchor': flip ? 'end' : 'start', 'dominant-baseline': 'central', 'font-size': fs, 'font-weight': g.depth === 1 ? 800 : 600, transform: `rotate(${deg} ${x} ${y})` });
      }
      t.setAttribute('fill', '#333');
      t.setAttribute('stroke', '#FAFAF7');
      t.setAttribute('stroke-width', 5);
      t.setAttribute('paint-order', 'stroke');
      t.textContent = g.n;
      grp.append(t);
    }
    nodes.append(grp);
    circles.push({ c, ring });
  });
  const api = {
    svg, R, pos,
    update(state) {
      L.groups.forEach((g, gi) => {
        const col = nodeColors(L, state, gi);
        circles[gi].c.setAttribute('fill', col.fill);
        circles[gi].c.setAttribute('stroke', col.border);
      });
    },
    setHighlight(gi) {
      circles.forEach((x, i) => x.ring.setAttribute('stroke', i === gi ? '#3D6BE0' : 'transparent'));
    },
  };
  api.update(st);
  return api;
}

// 끌어서 옮기기·휠·두 손가락으로 확대 (도감). onTap(gi)는 마디를 눌렀을 때.
export function makePanZoom(app, wrap, tree, onTap) {
  const v = { x: 0, y: 0, k: 1 };
  const apply = () => { tree.svg.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`; };
  const fit = () => {
    const w = wrap.clientWidth || wrap.offsetWidth, hgt = wrap.clientHeight || wrap.offsetHeight;
    const D = 2 * tree.R;
    v.k = Math.min(w, hgt) / D * 1.02;
    v.x = (w - D * v.k) / 2; v.y = (hgt - D * v.k) / 2;
    apply();
  };
  const zoomAt = (px, py, f) => {
    const nk = Math.max(0.15, Math.min(3, v.k * f));
    const ff = nk / v.k;
    v.x = px - (px - v.x) * ff; v.y = py - (py - v.y) * ff; v.k = nk;
    apply();
  };
  const local = (e) => {
    // 회전 상태에서도 맞도록 무대 좌표로 바꾼 뒤 wrap의 무대 안 위치를 뺀다
    const p = app.view.toStage(e.clientX, e.clientY);
    const off = offsetInStage(wrap);
    return { x: p.x - off.x, y: p.y - off.y };
  };
  const pts = new Map();
  let moved = 0, pinch = null;
  wrap.addEventListener('pointerdown', (e) => {
    wrap.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, local(e));
    moved = 0;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k: v.k };
    }
  });
  wrap.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    const cur = local(e);
    pts.set(e.pointerId, cur);
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.k * d) / pinch.d / v.k);
      moved += 10;
      return;
    }
    v.x += cur.x - prev.x; v.y += cur.y - prev.y;
    moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y);
    apply();
  });
  const end = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (moved < 8 && e.type === 'pointerup') {
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.closest && x.closest('.node'));
      const node = hit && hit.closest('.node');
      if (node) onTap(Number(node.getAttribute('data-g')));
    }
  };
  wrap.addEventListener('pointerup', end);
  wrap.addEventListener('pointercancel', end);
  wrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    zoomAt(p.x, p.y, Math.exp(-e.deltaY * 0.0015));
  }, { passive: false });
  return { fit, v, apply };
}

// 요소의 무대 안 위치 (변환 없는 offset 합)
export function offsetInStage(node) {
  let x = 0, y = 0, e = node;
  while (e && e.id !== 'stage') { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; }
  return { x, y };
}

// 계통수 월드: 모든 그룹(노드)을 같은 크기의 둥근 상자로 방사형으로 놓는다.
// - 시조 그룹을 가운데, 계층마다 바깥 고리. 노드의 긴 변은 반지름 방향(바깥을 향함)
// - 고리 반지름은 계통마다, 계층마다 계산한다: 같은 고리의 이웃 노드가 겹치지 않을 만큼, 안쪽 고리와도 겹치지 않을 만큼
// - 노드 안에는 그룹 이름만. 글자 크기는 노드마다 이름 길이에 맞춘다
// - 카드 내용은 필요한 노드에만 넣었다가 뺀다(setContent). 카드 수가 늘어도 화면 요소 수는 거의 그대로다
// 카메라는 월드 전체에 이동·확대·회전을 건다.
import { STAR_COLORS } from '../core/rules.js';
import { groupStats } from '../core/game.js';

export const NODE = { W: 320, H: 150 };
const GAP_T = 44;   // 같은 고리의 이웃 노드 사이
const GAP_R = 260;  // 계층 사이 (연결선 자리). 엇갈린 두 겹 사이(GAP_SUB)보다 확연히 넓게
const GAP_SUB = 24; // 같은 계층의 안쪽·바깥쪽 겹 사이
export const BORDER = { silver: '#B3B9C3', gold: '#E0A800' };

const TAU = Math.PI * 2;
const wrapPi = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };

const layoutCache = new WeakMap();

// 각도: 잎 그룹마다 같은 몫, 자식이 있는 마디는 1을 더하고, 작은 가지도 최소 3몫을 받는다
export function angles(L) {
  const G = L.groups.length;
  const w = new Array(G).fill(0);
  const visit = (g) => {
    const ch = L.groups[g].children;
    w[g] = Math.max(3, ch.length ? ch.reduce((s, c) => s + visit(c), 0) + 1 : 1);
    return w[g];
  };
  visit(0);
  const ang = new Array(G).fill(0);
  // v0.6: 자식 묶음을 부모 몫의 가운데에 두고, 부모 각도는 첫 자식과 마지막 자식 각도의 가운데로 한다.
  // 아래에서 위로 한 번에 정해지므로(자식 각도가 먼저 정해진 뒤 부모) 되풀이 조정이 필요 없다.
  // 자식이 하나면 부모와 자식의 각도가 같아 연결선이 곧게 이어진다.
  const assign = (g, a0, a1) => {
    const ch = L.groups[g].children;
    if (!ch.length) { ang[g] = (a0 + a1) / 2; return; }
    const unit = (a1 - a0) / w[g];
    const total = ch.reduce((s, c) => s + w[c], 0);
    let a = a0 + ((w[g] - total) * unit) / 2;
    for (const c of ch) {
      const span = w[c] * unit;
      assign(c, a, a + span);
      a += span;
    }
    ang[g] = (ang[ch[0]] + ang[ch[ch.length - 1]]) / 2;
  };
  assign(0, -Math.PI / 2, Math.PI * 1.5);
  return ang;
}

// 같은 고리에서 이웃 노드가 겹치지 않을 최소 반지름 (안쪽 끝에서 중심 사이 현 ≥ 노드 높이 + 간격)
function ringNeed(ids, ang) {
  const { W, H } = NODE;
  let r = 0;
  if (ids.length < 2) return 0;
  for (let i = 0; i < ids.length; i++) {
    const delta = i + 1 < ids.length ? ang[ids[i + 1]] - ang[ids[i]] : ang[ids[0]] + TAU - ang[ids[i]];
    if (delta >= Math.PI) continue;
    r = Math.max(r, (H + GAP_T) / (2 * Math.sin(delta / 2)) + W / 2);
  }
  return r;
}

export function worldLayout(L) {
  if (layoutCache.has(L)) return layoutCache.get(L);
  const { W, H } = NODE;
  const ang = angles(L);
  const byDepth = [];
  L.groups.forEach((g, gi) => { (byDepth[g.depth] ||= []).push(gi); });
  const rad = new Array(L.groups.length).fill(0);
  const rings = [0];
  const rootHalf = Math.hypot(W, H) / 2;
  let outer = rootHalf;
  // 계층마다 반지름을 정한다. 이웃이 너무 촘촘해 반지름이 크게 늘어나는 고리는
  // 노드를 번갈아 안쪽·바깥쪽 두 겹으로 놓아(엇갈림) 반지름을 줄인다
  for (let d = 1; d < byDepth.length; d++) {
    const rmin = outer + W / 2 + GAP_R;
    const ids = byDepth[d].slice().sort((a, b) => ang[a] - ang[b]);
    const r1 = Math.max(rmin, ringNeed(ids, ang));
    if (ids.length > 3 && r1 > rmin + (W + GAP_R) * 0.8) {
      const ev = ids.filter((_, i) => i % 2 === 0), od = ids.filter((_, i) => i % 2 === 1);
      const ri = Math.ceil(Math.max(rmin, ringNeed(ev, ang), ringNeed(od, ang)));
      const ro = Math.ceil(ri + W + GAP_SUB);
      if (ro < r1) {
        ev.forEach((gi) => { rad[gi] = ri; });
        od.forEach((gi) => { rad[gi] = ro; });
        rings.push([ri, ro]);
        outer = ro + W / 2;
        continue;
      }
    }
    ids.forEach((gi) => { rad[gi] = Math.ceil(r1); });
    rings.push(Math.ceil(r1));
    outer = r1 + W / 2;
  }
  const radii = rings;
  // 연결선의 호 반지름: 계층 d의 바깥 끝과 계층 d+1의 안쪽 끝 사이 가운데
  const arcR = [];
  for (let d = 0; d < byDepth.length - 1; d++) {
    const outEdge = d === 0 ? rootHalf : Math.max(...byDepth[d].map((gi) => rad[gi])) + W / 2;
    const inEdge = Math.min(...byDepth[d + 1].map((gi) => rad[gi])) - W / 2;
    arcR.push((outEdge + inEdge) / 2);
  }
  const pos = L.groups.map((g, gi) => {
    const r = rad[gi];
    const a = g.depth === 0 ? 0 : ang[gi];
    return { x: r * Math.cos(ang[gi]), y: r * Math.sin(ang[gi]), a, r, depth: g.depth };
  });
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of pos) {
    const c = Math.cos(p.a), s = Math.sin(p.a);
    for (const [u, v] of [[-W / 2, -H / 2], [W / 2, -H / 2], [W / 2, H / 2], [-W / 2, H / 2]]) {
      const x = p.x + u * c - v * s, y = p.y + u * s + v * c;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
  }
  const out = { pos, radii, arcR, bounds: { minX: minX - 40, minY: minY - 40, maxX: maxX + 40, maxY: maxY + 40 } };
  layoutCache.set(L, out);
  return out;
}

// 이름 글자 크기: 한 줄과 두 줄(띄어쓰기에서 나눔) 중 더 크게 들어가는 쪽
let measureCtx = null;
function textWidth(text, px, weight = 800) {
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${px}px PretendardSub, 'Noto Sans KR', sans-serif`;
  return measureCtx.measureText(text).width;
}
export function fitLabel(name) {
  const { W, H } = NODE;
  const maxW = W - 40, maxH = H - 34, cap = 66;
  const w1 = textWidth(name, 100) / 100;
  let best = { lines: [name], fs: Math.min(cap, maxW / w1, maxH * 0.78) };
  const sp = [...name.matchAll(/ /g)].map((m) => m.index);
  for (const i of sp) {
    const a = name.slice(0, i), b = name.slice(i + 1);
    const w = Math.max(textWidth(a, 100), textWidth(b, 100)) / 100;
    const fs = Math.min(cap, maxW / w, maxH / 2.3);
    if (fs > best.fs * 1.04) best = { lines: [a, b], fs };
  }
  best.fs = Math.floor(best.fs);
  return best;
}

function nodeLook(L, st, gi) {
  const s = groupStats(L, st, gi);
  const tier = Math.max(1, Math.min(5, s.avgFloor));
  return { fill: STAR_COLORS[tier].fill, border: s.complete ? BORDER.gold : BORDER.silver };
}

// 월드 만들기. 반환: { el, layout, nodes, update(st), setContent(gi, el), contentOf(gi), setHighlight(gi), updateFlip(rot, contentToo) }
// 연결선 경로 (시험에서 호의 각도도 확인한다)
export function edgePath(L, lay = worldLayout(L)) {
  const { W, H } = NODE;
  // 연결선: 부모에서 바깥으로 직선 → 계층 사이의 호를 따라 자식 각도까지 → 자식까지 직선.
  // 부모마다 자기 몫(각도 범위) 안에서만 호를 그리므로 선이 서로 엇갈리지 않는다. 시조 그룹에서는 곧게 뻗는다.
  const f1 = (v) => v.toFixed(1);
  const at = (r, a) => `${f1(r * Math.cos(a))} ${f1(r * Math.sin(a))}`;
  let d = '';
  const arcs = [];
  L.groups.forEach((g, gi) => {
    if (g.parent < 0) return;
    const p = lay.pos[g.parent], c = lay.pos[gi];
    const ca = Math.atan2(c.y, c.x);
    const cr = c.r - W / 2;
    if (g.parent === 0) {
      // 시조 그룹 상자의 가장자리에서 자식 쪽으로 곧게
      const t = Math.min((W / 2) / Math.max(1e-6, Math.abs(Math.cos(ca))), (H / 2) / Math.max(1e-6, Math.abs(Math.sin(ca))));
      d += `M${at(t, ca)}L${at(cr, ca)}`;
      return;
    }
    const pa = Math.atan2(p.y, p.x);
    const R = lay.arcR[p.depth];
    d += `M${at(p.r + W / 2, pa)}L${at(R, pa)}`;
    // 각도 차이는 (-π, π]로 감싸 짧은 쪽으로 돈다.
    // (v0.4 오류: 왼쪽 ±π 경계를 사이에 둔 부모·자식은 차이가 약 2π가 되어 고리를 거의 한 바퀴 돌았다)
    const da = wrapPi(ca - pa);
    arcs.push({ gi, parent: g.parent, da });
    if (Math.abs(da) > 1e-4) d += `A${f1(R)} ${f1(R)} 0 0 ${da > 0 ? 1 : 0} ${at(R, ca)}`;
    d += `L${at(cr, ca)}`;
  });
  return { d, arcs };
}

export function buildWorld(L, st, { labels = true } = {}) {
  const lay = worldLayout(L);
  const { W, H } = NODE;
  const b = lay.bounds;
  const el = document.createElement('div');
  el.className = 'world';
  // 연결선 (부모 바깥 끝 → 자식 안쪽 끝)
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
  svg.setAttribute('width', bw); svg.setAttribute('height', bh);
  svg.setAttribute('viewBox', `${b.minX} ${b.minY} ${bw} ${bh}`);
  svg.style.left = `${b.minX}px`; svg.style.top = `${b.minY}px`;
  svg.classList.add('wlinks');
  const d = edgePath(L, lay).d;
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  el.append(svg);

  const nodes = L.groups.map((g, gi) => {
    const p = lay.pos[gi];
    const n = document.createElement('div');
    n.className = 'tnode';
    n.dataset.g = gi;
    Object.assign(n.style, { left: `${p.x - W / 2}px`, top: `${p.y - H / 2}px`, width: `${W}px`, height: `${H}px`, transform: `rotate(${p.a}rad)` });
    const lab = document.createElement('div');
    lab.className = 'tlabel';
    if (labels) {
      const f = fitLabel(g.n);
      lab.style.fontSize = `${f.fs}px`;
      f.lines.forEach((t) => { const s = document.createElement('span'); s.textContent = t; lab.append(s); });
    }
    n.append(lab);
    el.append(n);
    return { el: n, label: lab, content: null, flip: false };
  });

  const api = {
    el, layout: lay, nodes,
    update(state) {
      nodes.forEach((nd, gi) => {
        const lk = nodeLook(L, state, gi);
        nd.el.style.background = lk.fill;
        nd.el.style.borderColor = lk.border;
      });
    },
    // 몇 그룹만 다시 칠하기 (v0.8 분할 화면: 바뀐 그룹만)
    updateGroups(state, gis) {
      for (const gi of gis) {
        const lk = nodeLook(L, state, gi);
        nodes[gi].el.style.background = lk.fill;
        nodes[gi].el.style.borderColor = lk.border;
      }
    },
    // 노드 안 내용(카드). null이면 빼고 이름을 다시 보인다. 내용은 고유 크기로 만들고 노드에 맞게 줄인다
    setContent(gi, content) {
      const nd = nodes[gi];
      if (nd.content) nd.content.remove();
      nd.content = content;
      nd.el.classList.toggle('has-content', !!content);
      if (!content) return;
      content.classList.add('ncontent');
      nd.el.append(content);
      const cw = content.offsetWidth, ch = content.offsetHeight;
      const f = Math.min((W - 14) / cw, (H - 14) / ch);
      content.dataset.f = f;
      content.style.setProperty('--f', f);
      content.style.transform = `translate(-50%, -50%) scale(${f})${nd.flipContent ? ' rotate(180deg)' : ''}`;
    },
    contentOf: (gi) => nodes[gi].content,
    setHighlight(gi) { nodes.forEach((nd, i) => nd.el.classList.toggle('hl', i === gi)); },
    // 화면에서 거꾸로 보이는 노드의 이름(과 내용)을 뒤집어 늘 바로 읽히게 한다
    updateFlip(rot, contentToo) {
      nodes.forEach((nd, gi) => {
        const eff = lay.pos[gi].a + rot;
        const flip = Math.cos(eff) < -0.02;
        if (flip !== nd.flip) { nd.flip = flip; nd.el.classList.toggle('flip', flip); }
        const fc = contentToo && flip;
        if (fc !== !!nd.flipContent) {
          nd.flipContent = fc;
          if (nd.content) nd.content.style.transform = `translate(-50%, -50%) scale(${nd.content.dataset.f})${fc ? ' rotate(180deg)' : ''}`;
        }
      });
    },
  };
  api.update(st);
  return api;
}

// ------------------------------------------------------------ 카메라
// 화면 가운데에 월드의 점 (x, y)가 오고, 배율 k, 회전 rot(라디안, 시계 방향)
export function makeCamera(viewport, world, { onChange } = {}) {
  const cam = { x: 0, y: 0, k: 1, rot: 0 };
  let flight = null;
  const size = () => ({ w: viewport.clientWidth, h: viewport.clientHeight });
  const apply = () => {
    const { w, h } = size();
    world.style.transform = `translate(${w / 2}px, ${h / 2}px) rotate(${cam.rot}rad) scale(${cam.k}) translate(${-cam.x}px, ${-cam.y}px)`;
    onChange && onChange(cam);
  };
  const toWorld = (px, py) => {
    const { w, h } = size();
    const dx = px - w / 2, dy = py - h / 2;
    const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
    return { x: cam.x + (dx * c + dy * s) / cam.k, y: cam.y + (-dx * s + dy * c) / cam.k };
  };
  const toScreen = (wx, wy) => {
    const { w, h } = size();
    const ux = (wx - cam.x) * cam.k, uy = (wy - cam.y) * cam.k;
    const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
    return { x: w / 2 + ux * c - uy * s, y: h / 2 + ux * s + uy * c };
  };
  // 월드 점 wp가 화면 점 (px, py)에 오도록 중심을 맞춘다
  const keep = (wp, px, py) => {
    const { w, h } = size();
    const dx = px - w / 2, dy = py - h / 2;
    const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
    cam.x = wp.x - (dx * c + dy * s) / cam.k;
    cam.y = wp.y - (-dx * s + dy * c) / cam.k;
  };
  const api = {
    cam, apply, toWorld, toScreen, size,
    set(t) { api.stop(); Object.assign(cam, t); apply(); },
    pan(dx, dy) {
      const c = Math.cos(cam.rot), s = Math.sin(cam.rot);
      cam.x -= (dx * c + dy * s) / cam.k; cam.y -= (-dx * s + dy * c) / cam.k; apply();
    },
    zoomAt(px, py, f, kMin = 0.01, kMax = 12) {
      const wp = toWorld(px, py);
      cam.k = Math.max(kMin, Math.min(kMax, cam.k * f));
      keep(wp, px, py); apply();
    },
    rotateAt(px, py, da) {
      const wp = toWorld(px, py);
      cam.rot += da;
      keep(wp, px, py); apply();
    },
    // 두 손가락: 이전 두 점 → 새 두 점 (확대·회전·이동을 한꺼번에)
    pinch(a0, b0, a1, b1, kMin = 0.01, kMax = 12) {
      const m0 = { x: (a0.x + b0.x) / 2, y: (a0.y + b0.y) / 2 }, m1 = { x: (a1.x + b1.x) / 2, y: (a1.y + b1.y) / 2 };
      const wp = toWorld(m0.x, m0.y);
      const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y), d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
      if (d0 > 4) cam.k = Math.max(kMin, Math.min(kMax, cam.k * (d1 / d0)));
      cam.rot += wrapPi(Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x));
      keep(wp, m1.x, m1.y); apply();
    },
    // 월드 사각형(회전 rot 기준)이 화면에 들어오는 배율
    fitBoundsTarget(b, rot = 0, margin = 0.94) {
      const { w, h } = size();
      const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
      const bw = b.maxX - b.minX, bh = b.maxY - b.minY;
      return { x: cx, y: cy, k: Math.min(w / bw, h / bh) * margin, rot };
    },
    // 노드 하나가 바로 선 채로 화면을 채우는 목표
    nodeTarget(p, fill = 0.92) {
      const { w, h } = size();
      const k = Math.min((w * fill) / NODE.W, (h * fill) / NODE.H);
      return { x: p.x, y: p.y, k, rot: -p.a };
    },
    // 노드 안 내용(카드 묶음)이 바로 선 채로 화면을 채우는 목표. 내용이 없으면 노드 상자 기준
    contentTarget(p, content, fill = 0.94) {
      if (!content) return api.nodeTarget(p, fill);
      const { w, h } = size();
      const f = Number(content.dataset.f) || 1;
      const k = Math.min((w * fill) / (content.offsetWidth * f), (h * fill) / (content.offsetHeight * f));
      return { x: p.x, y: p.y, k, rot: -p.a };
    },
    // 부드럽게 옮겨 가기. 멀리 있으면 축소했다가 확대한다(지도 앱처럼)
    flyTo(t, ms) {
      api.stop();
      const s = { ...cam };
      const tr = s.rot + wrapPi(t.rot - s.rot);
      const dist = Math.hypot(t.x - s.x, t.y - s.y);
      const { w, h } = size();
      const kmin = Math.min(s.k, t.k);
      const kfit = (Math.min(w, h) * 0.9) / Math.max(1, dist);
      const kmid = Math.min(kmin, kfit);
      const dip = kmid < kmin * 0.95;
      const dur = ms <= 0 ? 0 : ms * (dip ? 1 + Math.min(0.9, 0.22 * Math.log2(kmin / kmid)) : 1);
      const l0 = Math.log(s.k), l1 = Math.log(t.k), lm = Math.log(kmid);
      const lc = dip ? 2 * lm - (l0 + l1) / 2 : (l0 + l1) / 2;
      return new Promise((resolve) => {
        const t0 = performance.now();
        const fl = { done: false, finish: false, resolve };
        flight = fl;
        const step = (now) => {
          if (fl.done) return;
          let u = dur ? Math.min(1, (now - t0) / dur) : 1;
          if (fl.finish) u = 1;
          const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
          cam.x = s.x + (t.x - s.x) * e;
          cam.y = s.y + (t.y - s.y) * e;
          cam.k = Math.exp((1 - e) * (1 - e) * l0 + 2 * e * (1 - e) * lc + e * e * l1);
          cam.rot = s.rot + (tr - s.rot) * e;
          apply();
          if (u >= 1) { fl.done = true; flight = null; resolve(); } else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    },
    finish() { if (flight) flight.finish = true; },
    stop() { if (flight) { flight.done = true; flight.resolve(); flight = null; } },
    flying: () => !!flight,
  };
  return api;
}

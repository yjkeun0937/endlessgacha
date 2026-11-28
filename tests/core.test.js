import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coinNow, spendCoins, newCoin, tickOf, formatPrecise } from '../js/core/coins.js';
import { COIN_MAX } from '../js/core/rules.js';
import {
  prepareLineage, newLinState, resolvePull, connTarget, convertDiamonds, maxConvert,
  shardsTo5, shardSegments, rollDraws, openRandom, lineageStats, allTo5, convertAllTo5,
} from '../js/core/game.js';
import { newSave, linStateFrom, linStateTo } from '../js/core/save.js';

test('코인: 최대치에서 밀리초 133에 뽑으면 200에 첫 0.01이 더해진다', () => {
  const c0 = newCoin(0);
  const t = 1_000_000_133;
  assert.equal(coinNow(c0, t), COIN_MAX);
  const c1 = spendCoins(c0, t, 1);
  assert.equal(coinNow(c1, t), COIN_MAX - 100);
  assert.equal(coinNow(c1, 1_000_000_199), COIN_MAX - 100);
  assert.equal(coinNow(c1, 1_000_000_200), COIN_MAX - 99);
  assert.equal(coinNow(c1, 1_000_000_200 + 10_000 - 100), COIN_MAX); // 10초 뒤 다시 최대
});

test('코인: 모자라면 뽑을 수 없고, 접속하지 않은 동안 쌓인 양도 같은 식', () => {
  const c = { base: 150, tick: tickOf(0) };
  assert.equal(spendCoins(c, 0, 2), null);
  assert.equal(coinNow(c, 10_000), 250); // 10초에 1개
  assert.equal(coinNow(c, 1e12), COIN_MAX);
  assert.equal(formatPrecise(742037), '7,420.37');
});

// 기획서 예시와 같은 모양의 작은 계통: 태양주변(0) > [태양계(1) > 소행성대(2), 토성계(3)]
function sampleLineage() {
  const cards = [];
  const groups = [];
  const G = (n, parent, conn, depth) => { groups.push({ n, e: n, i: '', parent, conn, depth, cards: [] }); return groups.length - 1; };
  const C = (n, g, s, child = -1) => { cards.push({ k: n, n, e: n, i: '', g, c: child, s, p: 0, t: [] }); groups[g].cards.push(cards.length - 1); return cards.length - 1; };
  const g0 = G('태양주변', -1, -1, 0);
  const cSol = C('태양계', g0, 0); C('시리우스계', g0, 1);
  const g1 = G('태양계', g0, cSol, 1); cards[cSol].c = g1;
  C('태양', g1, 1); const cAst = C('소행성대*', g1, 0); const cSat = C('토성계*', g1, 0);
  const g2 = G('소행성대', g1, cAst, 2); cards[cAst].c = g2; C('세레스', g2, 1); C('베스타', g2, 2);
  const g3 = G('토성계', g1, cSat, 2); cards[cSat].c = g3; C('토성', g3, 1); C('타이탄', g3, 3);
  return prepareLineage({ id: 't', name: 't', groups, cards });
}

test('순회: 깊은 계층부터, 컴플리트되면 바로 부모로 (기획서 예시)', () => {
  const L = sampleLineage();
  const st = newLinState(L);
  const ci = (n) => L.cards.findIndex((c) => c.n === n);
  // 소행성대 컴플리트 + 토성계 컴플리트 + 태양주변 카드
  const res = resolvePull(L, st, [ci('세레스'), ci('베스타'), ci('토성'), ci('타이탄'), ci('시리우스계')]);
  const order = res.visits.map((v) => `${L.groups[v.g].n}:${v.kind}`);
  assert.deepEqual(order, ['소행성대:draw', '태양계:chain', '토성계:draw', '태양계:chain', '태양주변:draw']);
  assert.equal(st.stars[ci('소행성대*')], 3);
  assert.equal(res.rewards.pieces, 2);
  assert.ok(res.visits[0].msgs.includes('first') && res.visits[0].msgs.includes('complete'));
});

test('연결 카드: 자식 평균(버림) 4 이상이면 4성, 모두 5성이면 5성, 연쇄 컴플리트와 금색 티켓', () => {
  const L = sampleLineage();
  const st = newLinState(L);
  const ci = (n) => L.cards.findIndex((c) => c.n === n);
  st.stars[ci('세레스')] = 5; st.stars[ci('베스타')] = 4;
  assert.equal(connTarget(L, st, 2), 4);
  st.stars[ci('베스타')] = 5;
  assert.equal(connTarget(L, st, 2), 5);
  // 새 상태에서 일반 카드를 모두 뽑으면 시조 그룹까지 연쇄 컴플리트
  const st2 = newLinState(L);
  const all = L.cards.map((c, i) => (c.c < 0 ? i : -2)).filter((i) => i >= 0);
  const res = resolvePull(L, st2, all);
  assert.equal(res.rewards.lineageComplete, true);
  assert.equal(res.rewards.gold, 1);
  assert.equal(res.rewards.pieces, 4);
  assert.equal(st2.stars[ci('태양계')], 3);
  // 1성 카드 둘뿐인 그룹을 중복으로 5성까지 올리면 연결 카드도 5성
  const st3 = newLinState(L);
  resolvePull(L, st3, [...new Array(8).fill(ci('세레스')), ...new Array(25).fill(ci('베스타'))]);
  assert.equal(st3.stars[ci('소행성대*')], 5);
});

test('조각과 돌파: 필요 중복 1성 7장, 2성 24장, 3성 50장, MAX 중복은 다이아몬드', () => {
  for (const [star, dups] of [[1, 7], [2, 24], [3, 50]]) {
    const L = sampleLineage();
    const target = L.cards.findIndex((c) => c.c < 0 && c.s === star);
    const st = newLinState(L);
    resolvePull(L, st, new Array(dups).fill(target)); // 첫 장은 신규
    assert.equal(st.stars[target], 4, `${star}성: 중복 ${dups - 1}장이면 아직 4성`);
    resolvePull(L, st, [target]);
    assert.equal(st.stars[target], 5, `${star}성: 중복 ${dups}장이면 5성`);
    const r = resolvePull(L, st, [target, target]);
    assert.equal(r.rewards.dia, { 1: 10, 2: 3, 3: 1 }[star] * 2);
  }
});

test('조각 막대 구간: 1성 + 60 → 30 돌파 후 2성 30/50', () => {
  assert.deepEqual(shardSegments(1, 0, 60), [
    { star: 1, need: 30, from: 0, to: 30, breakthrough: true },
    { star: 2, need: 50, from: 0, to: 30, breakthrough: false },
  ]);
});

test('다이아몬드 변환: 단위와 최댓값, 돌파 후 연결 카드 성급 상승', () => {
  const L = sampleLineage();
  const st = newLinState(L);
  const ci = (n) => L.cards.findIndex((c) => c.n === n);
  resolvePull(L, st, [ci('세레스'), ci('베스타')]);
  st.stars[ci('세레스')] = 5;
  st.dia = 100000;
  const b = ci('베스타'); // 2성, 조각 1개 = 80
  assert.equal(shardsTo5(st, b), 350);
  assert.equal(maxConvert(L, st, b), 350 * 80);
  assert.equal(convertDiamonds(L, st, b, 79), null);
  const r = convertDiamonds(L, st, b, 350 * 80);
  assert.equal(r.s1, 5);
  assert.deepEqual(r.upgrades, [{ ci: ci('소행성대*'), from: 3, to: 5 }]);
  assert.equal(st.dia, 100000 - 28000);
});

test('실제 데이터: 그룹 20장 상한, 성급 비율, 저장 왕복', () => {
  const L = prepareLineage(JSON.parse(readFileSync(new URL('../data/livestock.json', import.meta.url))));
  for (const g of L.groups) assert.ok(g.cards.length <= 20, g.n);
  const n = L.normalCount;
  assert.equal(L.byStar[3].length, Math.round(n * 0.03));
  assert.equal(L.byStar[2].length, Math.round(n * 0.10));
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const st = newLinState(L);
  resolvePull(L, st, rollDraws(L, 3000, rng, 0));
  const st2 = linStateFrom(L, JSON.parse(JSON.stringify(linStateTo(L, st))));
  assert.deepEqual([...st2.stars], [...st.stars]);
  assert.deepEqual([...st2.shards], [...st.shards]);
  assert.ok(lineageStats(L, st).owned > 0);
});

test('계통 개방: 조각 100개 또는 은색 티켓으로 무작위, 열 계통이 없으면 그대로 쌓인다', () => {
  const s = newSave(0);
  const all = ['livestock', 'b', 'c'];
  s.tickets.pieces = 150;
  assert.ok(openRandom(s, all, 'pieces', () => 0.9));
  assert.equal(s.tickets.pieces, 50);
  s.tickets.silver = 3;
  openRandom(s, all, 'silver', () => 0);
  assert.equal(openRandom(s, all, 'silver', () => 0), null);
  assert.equal(s.tickets.silver, 2);
});

test('v0.2: 그룹 카드 배치는 5장까지 한 줄, 6장부터 두 줄로 가장 좁게', async () => {
  const { groupCols } = await import('../js/screens/process.js');
  assert.deepEqual([1, 5, 6, 9, 10, 13, 20].map(groupCols), [1, 5, 3, 5, 5, 7, 10]);
});

test('v0.2: 충전 완료 시각', async () => {
  const { coinFullAt, formatFullAt } = await import('../js/core/coins.js');
  const c = { base: COIN_MAX - 100, tick: 1000 };
  assert.equal(coinFullAt(c), (1000 + 100) * 100); // 10초 뒤
  assert.equal(formatFullAt(new Date(2026, 11, 3, 14, 2, 20).getTime()), '26.12. 3. 14:02:20');
});

test('v0.3: 계통수 노드는 같은 크기이고 서로 겹치지 않는다 (가축 동물, 약 4,000장 시험 계통)', async () => {
  const { worldLayout, NODE } = await import('../js/ui/world.js');
  const { makeBigTest } = await import('../js/core/synthetic.js');
  const base = JSON.parse(readFileSync(new URL('../data/livestock.json', import.meta.url)));
  const big = prepareLineage(makeBigTest(JSON.parse(JSON.stringify(base))));
  assert.ok(big.normalCount > 3800 && big.groups.every((g) => g.cards.length <= 20));
  const more = ['space', 'world', 'dinosaurs', 'elements', 'winter', 'summer', 'korea'].map((id) => prepareLineage(JSON.parse(readFileSync(new URL(`../data/${id}.json`, import.meta.url)))));
  for (const L of [prepareLineage(base), big, ...more]) {
    const { pos } = worldLayout(L);
    const corners = (p) => {
      const c = Math.cos(p.a), s = Math.sin(p.a);
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [p.x + (u * NODE.W / 2) * c - (v * NODE.H / 2) * s, p.y + (u * NODE.W / 2) * s + (v * NODE.H / 2) * c]);
    };
    const proj = (cs, ax) => { let a = Infinity, b = -Infinity; for (const [x, y] of cs) { const d = x * ax[0] + y * ax[1]; a = Math.min(a, d); b = Math.max(b, d); } return [a, b]; };
    const C = pos.map(corners);
    let overlaps = 0;
    for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) {
      if (Math.hypot(pos[i].x - pos[j].x, pos[i].y - pos[j].y) > NODE.W + NODE.H) continue;
      const axes = [pos[i].a, pos[i].a + Math.PI / 2, pos[j].a, pos[j].a + Math.PI / 2].map((a) => [Math.cos(a), Math.sin(a)]);
      if (!axes.some((ax) => { const a = proj(C[i], ax), b = proj(C[j], ax); return a[1] < b[0] || b[1] < a[0]; })) overlaps++;
    }
    assert.equal(overlaps, 0, L.id);
  }
});

test('v0.5: 연결선의 호는 짧은 쪽으로 돌고, 같은 단계의 다른 부모 호와 겹치지 않는다', async () => {
  const { worldLayout, edgePath } = await import('../js/ui/world.js');
  const { makeBigTest } = await import('../js/core/synthetic.js');
  const base = JSON.parse(readFileSync(new URL('../data/livestock.json', import.meta.url)));
  const big = prepareLineage(makeBigTest(JSON.parse(JSON.stringify(base))));
  const TAU = Math.PI * 2, mod = (a) => ((a % TAU) + TAU) % TAU;
  const more = ['space', 'world', 'dinosaurs', 'elements', 'winter', 'summer', 'korea'].map((id) => prepareLineage(JSON.parse(readFileSync(new URL(`../data/${id}.json`, import.meta.url)))));
  for (const L of [prepareLineage(base), big, ...more]) {
    const lay = worldLayout(L);
    const { arcs } = edgePath(L, lay);
    // 부모마다 호가 덮는 각도 구간 [s, s+len]
    const span = new Map();
    for (const { parent, da } of arcs) {
      assert.ok(Math.abs(da) < Math.PI, `${L.id}: 호가 너무 길다 ${da}`);
      const pa = Math.atan2(lay.pos[parent].y, lay.pos[parent].x);
      const o = span.get(parent) || { lo: 0, hi: 0, pa };
      o.lo = Math.min(o.lo, da); o.hi = Math.max(o.hi, da);
      span.set(parent, o);
    }
    const list = [...span.entries()].map(([p, o]) => ({ depth: lay.pos[p].depth, s: mod(o.pa + o.lo), len: o.hi - o.lo }));
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.depth !== b.depth) continue;
      const hit = mod(b.s - a.s) < a.len - 1e-6 || mod(a.s - b.s) < b.len - 1e-6;
      assert.ok(!hit, `${L.id}: 단계 ${a.depth}의 호가 겹친다`);
    }
  }
});

test('v0.6: 부모 그룹은 자식 그룹 배치의 가운데에 있고, 자식이 하나면 연결선이 곧다', async () => {
  const { worldLayout, edgePath, angles } = await import('../js/ui/world.js');
  const { makeBigTest } = await import('../js/core/synthetic.js');
  const base = JSON.parse(readFileSync(new URL('../data/livestock.json', import.meta.url)));
  const big = prepareLineage(makeBigTest(JSON.parse(JSON.stringify(base))));
  const more = ['space', 'world', 'dinosaurs', 'elements', 'winter', 'summer', 'korea'].map((id) => prepareLineage(JSON.parse(readFileSync(new URL(`../data/${id}.json`, import.meta.url)))));
  for (const L of [prepareLineage(base), big, ...more]) {
    const ang = angles(L);
    for (const g of L.groups) {
      if (!g.children.length || g.parent < 0) continue;
      const mid = (ang[g.children[0]] + ang[g.children[g.children.length - 1]]) / 2;
      assert.ok(Math.abs(ang[L.groups.indexOf(g)] - mid) < 1e-9);
    }
    const { arcs } = edgePath(L, worldLayout(L));
    for (const { parent, da } of arcs) if (L.groups[parent].children.length === 1) assert.ok(Math.abs(da) < 1e-6, `${L.id}: 자식 하나인 연결선이 꺾임`);
  }
});

// v0.8 화면 분할: 칸 여러 개가 의존 관계를 지키며 그룹을 나눠 보여 준다
function simulateLanes(L, visits, k, visitDeps) {
  const { need, succ } = visitDeps(L, visits);
  const taken = new Uint8Array(visits.length);
  const doneAt = new Array(visits.length).fill(-1);
  const startAt = new Array(visits.length).fill(-1);
  const order = [];
  const busy = Array.from({ length: k }, () => null); // [visit, 끝나는 때]
  let t = 0;
  while (order.length < visits.length || busy.some(Boolean)) {
    for (let l = 0; l < k; l++) {
      if (busy[l]) continue;
      let best = -1;
      for (let i = 0; i < visits.length; i++) if (!taken[i] && need[i] === 0) { best = i; break; }
      if (best < 0) continue;
      taken[best] = 1; startAt[best] = t; order.push(best);
      busy[l] = [best, t + 1 + (best % 3)]; // 그룹마다 걸리는 시간이 다르다
    }
    t++;
    for (let l = 0; l < k; l++) {
      if (busy[l] && busy[l][1] <= t) { const i = busy[l][0]; doneAt[i] = t; for (const j of succ[i]) need[j]--; busy[l] = null; }
    }
    if (t > 100000) throw new Error('멈춤');
  }
  return { order, startAt, doneAt };
}

test('v0.8: 분할 칸 배치와 의존 관계(1칸이면 원래 순서, 여러 칸이면 자손 그룹이 먼저 끝난다)', async () => {
  const { visitDeps, laneRects } = await import('../js/screens/process.js');
  assert.equal(laneRects(1, 1600, 900).length, 1);
  const r2 = laneRects(2, 1600, 900), r4 = laneRects(4, 1600, 900);
  assert.equal(r2.length, 2); assert.equal(r4.length, 4);
  for (const rs of [r2, r4]) for (let a = 0; a < rs.length; a++) for (let b = a + 1; b < rs.length; b++) {
    const A = rs[a], B = rs[b];
    assert.ok(A.x + A.w <= B.x || B.x + B.w <= A.x || A.y + A.h <= B.y || B.y + B.h <= A.y, '칸이 겹친다');
  }
  for (const id of ['livestock', 'dinosaurs', 'world']) {
    const L = prepareLineage(JSON.parse(readFileSync(new URL(`../data/${id}.json`, import.meta.url))));
    let seed = 11;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const st = newLinState(L);
    resolvePull(L, st, rollDraws(L, 400, rng, 0));
    const { visits } = resolvePull(L, st, rollDraws(L, 400, rng, 0));
    const one = simulateLanes(L, visits, 1, visitDeps);
    assert.deepEqual(one.order, visits.map((_, i) => i), `${id}: 1칸 순서`);
    const under = (a, b) => { for (let x = a; x >= 0; x = L.groups[x].parent) if (x === b) return true; return false; };
    for (const k of [2, 4]) {
      const sim = simulateLanes(L, visits, k, visitDeps);
      for (let j = 0; j < visits.length; j++) for (let i = 0; i < j; i++) {
        if (under(visits[i].g, visits[j].g)) assert.ok(sim.doneAt[i] <= sim.startAt[j], `${id} ${k}칸: ${i} → ${j}`);
      }
    }
  }
});

test('v0.8: 공룡 계통의 공룡이 아닌 고대 파충류 그룹', () => {
  const L = prepareLineage(JSON.parse(readFileSync(new URL('../data/dinosaurs.json', import.meta.url))));
  for (const g of L.groups) assert.ok(g.cards.length <= 20, g.n);
  const gi = L.groups.findIndex((g) => g.n === '공룡이 아닌 고대 파충류');
  assert.ok(gi > 0 && L.groups[gi].parent === 0);
  const inside = (ci) => { for (let x = L.cards[ci].g; x >= 0; x = L.groups[x].parent) if (x === gi) return true; return false; };
  const cards = L.cards.filter((c, ci) => c.c < 0 && inside(ci));
  assert.ok(cards.length >= 500, `${cards.length}장`);
  for (const c of cards) assert.ok(c.t[0].endsWith('공룡은 아니다.'), c.n);
  assert.ok(L.book && L.book.length > 20);
});

test('v0.9: 모든 카드 5성 돌파 — 못 얻은 카드가 있으면 불가, 다이아가 충분하면 한 번에 모두 5성', () => {
  const L = sampleLineage();
  const st = newLinState(L);
  L.cards.forEach((c, ci) => { if (c.c < 0) st.stars[ci] = 1; });
  st.stars[L.cards.findIndex((c) => c.c < 0)] = 0;
  st.dia = 1e9;
  assert.equal(allTo5(L, st).possible, false); // 못 얻은 카드
  L.cards.forEach((c, ci) => { if (c.c < 0) st.stars[ci] = Math.max(1, st.stars[ci]); });
  const a = allTo5(L, st);
  assert.ok(a.possible && a.cost > 0);
  st.dia = a.cost - 1;
  assert.equal(allTo5(L, st).possible, false); // 다이아 모자람
  st.dia = a.cost + 5;
  const r = convertAllTo5(L, st);
  assert.equal(r.spent, a.cost);
  assert.equal(st.dia, 5);
  assert.ok([...st.stars].every((s) => s === 5), '연결 카드까지 모두 5성');
  assert.equal(allTo5(L, st).possible, false);
});

test('v0.12: 큰 계통의 시작 계통 — 크기, 연결 관계, 컴플리트 보상(조각 20), 전체로 넓혀도 카드가 이어진다', async () => {
  const { startLineage, lineagePhase, isMaxed } = await import('../js/core/game.js');
  for (const id of ['livestock', 'space', 'world', 'dinosaurs', 'korea']) {
    const full = prepareLineage(JSON.parse(readFileSync(new URL(`../data/${id}.json`, import.meta.url))));
    assert.equal(full.size, 'large');
    assert.ok(full.starts.length >= 2 && full.starts.length <= 4, `${id} 시작 계통 수`);
    assert.equal(lineagePhase(full, undefined), 'choose');
    assert.equal(lineagePhase(full, { si: 0, full: false }), 'start');
    assert.equal(lineagePhase(full, { si: 0, full: true }), 'full');
    full.starts.forEach((s, si) => {
      const L = startLineage(full, si);
      assert.equal(L.cards.length, s.cards, `${id}/${s.n} 카드 수`);
      assert.equal(L.groups.length, s.groups, `${id}/${s.n} 그룹 수`);
      assert.ok(s.cards >= 200 && s.cards <= 500, `${id}/${s.n} ${s.cards}장`);
      assert.equal(L.groups[0].parent, -1);
      L.groups.forEach((g, gi) => {
        for (const ci of g.cards) assert.equal(L.cards[ci].g, gi);
        if (gi > 0) { assert.equal(L.cards[g.conn].c, gi); assert.ok(g.parent < gi); }
      });
      L.cards.forEach((c, ci) => assert.ok(L.groups[c.g].cards.includes(ci)));
      // 모두 얻으면 시작 계통 컴플리트: 조각(그룹 수 + 20), 금색 티켓 없음
      const st = newLinState(L);
      const draws = [];
      L.cards.forEach((c, ci) => { if (c.c < 0) draws.push(ci); });
      const res = resolvePull(L, st, draws);
      assert.equal(res.rewards.completeKind, 'start');
      assert.equal(res.rewards.gold, 0);
      assert.equal(res.rewards.pieces, L.groups.length + 20);
      // 카드 키로 저장 → 전체 계통에서 그대로
      const back = linStateFrom(full, linStateTo(L, st));
      const owned = [...back.stars].filter((x) => x > 0).length;
      assert.equal(owned, L.cards.length);
      assert.ok(!isMaxed(full, back));
    });
  }
});

test('v0.12: 작은 계통 컴플리트는 조각 20개, 큰 계통 전체 컴플리트는 금색 티켓', () => {
  const L = sampleLineage();
  for (const [size, kind] of [['small', 'small'], ['large', 'large']]) {
    L.size = size;
    const st = newLinState(L);
    const draws = [];
    L.cards.forEach((c, ci) => { if (c.c < 0) draws.push(ci); });
    const r = resolvePull(L, st, draws).rewards;
    assert.equal(r.completeKind, kind);
    assert.equal(r.gold, kind === 'large' ? 1 : 0);
    assert.equal(r.pieces, L.groups.length + (kind === 'small' ? 20 : 0));
  }
});

test('v0.13: 작은 계통(원소·동계·하계)과 큰 계통 크기, 그룹 20장 이하, 카드 키 유일', () => {
  const idx = JSON.parse(readFileSync(new URL('../data/lineages.json', import.meta.url))).lineages;
  for (const m of idx) {
    const L = prepareLineage(JSON.parse(readFileSync(new URL(`../data/${m.id}.json`, import.meta.url))));
    const n = L.cards.length;
    if (L.size === 'small') { assert.ok(n >= 100 && n <= 500, `${m.id} ${n}`); assert.equal(L.starts.length, 0); }
    else assert.ok(n >= 1000 && n <= 5000, `${m.id} ${n}`);
    for (const g of L.groups) assert.ok(g.cards.length <= 20, `${m.id}/${g.n} ${g.cards.length}`);
    assert.equal(new Set(L.cards.map((c) => c.k)).size, n, `${m.id} 키`);
  }
  const small = idx.filter((m) => m.size === 'small').map((m) => m.id).sort();
  assert.deepEqual(small, ['elements', 'summer', 'winter']);
  const W = idx.find((m) => m.id === 'winter'), S = idx.find((m) => m.id === 'summer'), E = idx.find((m) => m.id === 'elements');
  assert.equal(W.normal, 116); assert.equal(S.normal, 329); assert.equal(E.normal, 118);
});

test('v0.14: 한국 행정구역 — 시·도 16곳, 읍·면·동 3,561곳, 겹치는 이름 없음, 시작 계통 3개', () => {
  const L = prepareLineage(JSON.parse(readFileSync(new URL('../data/korea.json', import.meta.url))));
  assert.equal(L.size, 'large');
  assert.equal(L.groups[0].n, '대한민국');
  assert.equal(L.groups.filter((g) => g.parent === 0).length, 16);
  const normal = L.cards.filter((c) => c.c < 0);
  assert.equal(normal.length, 3561);
  assert.equal(new Set(L.cards.map((c) => c.n)).size, L.cards.length, '카드 이름이 겹친다');
  for (const n of ['중구(대전시)', '고성군(강원도)', '고성군(경상남도)', '남구(포항시)', '종로1·2·3·4가동']) {
    assert.ok(L.cards.some((c) => c.n === n), n);
  }
  assert.deepEqual(L.starts.map((s) => s.n), ['서울특별시', '부산·울산', '강원·제주']);
  for (const s of L.starts) assert.ok(s.cards >= 200 && s.cards <= 500, `${s.n} ${s.cards}`);
});

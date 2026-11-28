// 뽑기·조각·돌파·연결 카드·계통 개방 규칙 (화면과 무관한 순수 로직)
import {
  NEED, DUP_SHARDS, MAX_DIA, DIA_PER_SHARD, RARITY_P, PIECES_PER_OPEN, SMALL_COMPLETE_PIECES,
} from './rules.js';

// ------------------------------------------------------------ 계통 데이터 준비
// json: data/<id>.json. 카드 c: {k,n,e,i,g,c,s,p,t}, 그룹 g: {n,e,i,parent,conn,depth,cards}
export function prepareLineage(json) {
  const L = json;
  L.byStar = { 1: [], 2: [], 3: [] };
  L.keyIndex = new Map();
  L.normalCount = 0;
  L.connCount = 0;
  L.cards.forEach((c, i) => {
    L.keyIndex.set(c.k, i);
    if (c.c >= 0) L.connCount++;
    else { L.normalCount++; L.byStar[c.s].push(i); }
  });
  L.maxDepth = 0;
  L.groups.forEach((g, gi) => {
    g.children = [];
    L.maxDepth = Math.max(L.maxDepth, g.depth);
  });
  L.groups.forEach((g, gi) => { if (g.parent >= 0) L.groups[g.parent].children.push(gi); });
  return L;
}

// ------------------------------------------------------------ v0.12 큰 계통의 시작 계통
// 시작 계통 = 큰 계통 안의 작은 부분. 고른 그룹이 하나면 그 그룹이 뿌리, 여럿이면 가장 가까운 공통 조상이 뿌리이고,
// 뿌리에서 고른 그룹까지 가는 길의 그룹에는 길에 놓인 자식의 연결 카드만 넣는다(tools/build.py 의 start_subset 과 같은 규칙).
// 카드 키·태생 성급·그림은 원래 계통 것을 그대로 쓰므로, 저장(카드 키 기준)은 시작 계통과 전체 계통 사이에서 그대로 이어진다.
export function startLineage(full, si) {
  const start = full.starts[si];
  const G = full.groups;
  const anc = (gi) => { const out = []; for (let x = gi; x >= 0; x = G[x].parent) out.push(x); return out; };
  const sel = start.g;
  let root = sel[0];
  if (sel.length > 1) {
    let common = new Set(anc(sel[0]));
    for (const g of sel.slice(1)) { const a = new Set(anc(g)); common = new Set([...common].filter((x) => a.has(x))); }
    root = [...common].sort((a, b) => G[b].depth - G[a].depth)[0];
  }
  const inFull = new Set();
  const stack = [...sel];
  while (stack.length) { const g = stack.pop(); inFull.add(g); stack.push(...G[g].children); }
  const path = new Set();
  for (const g of sel) {
    if (g === root) continue;
    for (const a of anc(g).slice(1)) { path.add(a); if (a === root) break; }
  }
  for (const g of inFull) path.delete(g);
  const inc = [...new Set([...inFull, ...path])].sort((a, b) => a - b);
  const gmap = new Map(inc.map((g, i) => [g, i]));
  const keepCard = (c) => inFull.has(c.g) || (path.has(c.g) && gmap.has(c.c));
  const cis = [];
  full.cards.forEach((c, ci) => { if (keepCard(c)) cis.push(ci); });
  const cmap = new Map(cis.map((ci, i) => [ci, i]));
  const cards = cis.map((ci) => {
    const c = full.cards[ci];
    return { ...c, g: gmap.get(c.g), c: c.c >= 0 ? gmap.get(c.c) : -1 };
  });
  const groups = inc.map((gi) => {
    const g = G[gi];
    return {
      n: g.n, e: g.e, i: g.i, parent: gi === root ? -1 : gmap.get(g.parent), conn: gi === root ? -1 : cmap.get(g.conn),
      depth: g.depth - G[root].depth, cards: g.cards.filter((ci) => cmap.has(ci)).map((ci) => cmap.get(ci)),
    };
  });
  const L = prepareLineage({
    id: full.id, name: full.name, en: full.en, desc: full.desc, flavor: full.flavor, book: full.book,
    order: full.order, size: full.size, starts: [], sprite: full.sprite, groups, cards,
  });
  L.sub = { si, name: start.n, info: start.i, fullCards: full.cards.length, fullGroups: full.groups.length };
  return L;
}

// 계통의 지금 단계: 'full' 전체, 'start' 시작 계통, 'choose' 아직 시작 계통을 고르지 않음
// phase = save.starts[id] ({ si, full })
export function lineagePhase(full, phase) {
  if (!full.starts || !full.starts.length) return 'full';
  if (!phase) return 'choose';
  return phase.full ? 'full' : 'start';
}

// ------------------------------------------------------------ 카드 상태
// stars[ci]: 0 = 못 얻음, 1~5 = 현재 성급. shards[ci]: 현재 성급의 조각
export function newLinState(L) {
  return { stars: new Uint8Array(L.cards.length), shards: new Uint16Array(L.cards.length), dia: 0 };
}

export function groupStats(L, st, gi) {
  const ids = L.groups[gi].cards;
  let owned = 0, sum = 0, five = 0;
  for (const ci of ids) {
    const s = st.stars[ci];
    if (s > 0) owned++;
    if (s >= 5) five++;
    sum += s;
  }
  const n = ids.length;
  return {
    owned, total: n, sum, avg: sum / n, avgFloor: Math.floor(sum / n),
    any: owned > 0, complete: owned === n, all5: five === n,
  };
}

// 연결 카드가 가져야 할 성급: 자식 그룹을 컴플리트하면 3성, 평균(버림) 4 이상이면 4성, 모두 5성이면 5성
export function connTarget(L, st, childGi) {
  const s = groupStats(L, st, childGi);
  if (!s.complete) return 0;
  if (s.all5) return 5;
  if (s.avgFloor >= 4) return 4;
  return 3;
}

export function lineageStats(L, st) {
  let owned = 0, normalOwned = 0, connOwned = 0, sum = 0, five = 0;
  L.cards.forEach((c, ci) => {
    const s = st.stars[ci];
    sum += s;
    if (s > 0) { owned++; if (c.c >= 0) connOwned++; else normalOwned++; }
    if (s >= 5) five++;
  });
  let complete = 0, empty = 0;
  for (let gi = 0; gi < L.groups.length; gi++) {
    const g = groupStats(L, st, gi);
    if (g.complete) complete++;
    if (!g.any) empty++;
  }
  return {
    owned, total: L.cards.length, normalOwned, normal: L.normalCount, connOwned, conn: L.connCount,
    avg: sum / L.cards.length, groups: L.groups.length, groupsComplete: complete, groupsEmpty: empty,
    allComplete: owned === L.cards.length, all5: five === L.cards.length,
  };
}

export const isMaxed = (L, st) => st.stars.every((s) => s >= 5);

// 현재 성급에서 5성까지 남은 조각
export function shardsTo5(st, ci) {
  const s = st.stars[ci];
  if (s <= 0 || s >= 5) return 0;
  let need = NEED[s] - st.shards[ci];
  for (let k = s + 1; k < 5; k++) need += NEED[k];
  return need;
}

// 조각을 더하고 돌파를 자동 진행. 5성이 되면 남는 조각은 버린다.
function addShards(st, ci, n) {
  let s = st.stars[ci];
  let sh = st.shards[ci] + n;
  while (s < 5 && sh >= NEED[s]) { sh -= NEED[s]; s++; }
  if (s >= 5) { s = 5; sh = 0; }
  st.stars[ci] = s;
  st.shards[ci] = sh;
}

// ------------------------------------------------------------ 뽑기
// 결과 배열: 카드 번호, 또는 -1(발견: 은색 티켓)
export function rollDraws(L, n, rng, discoveryRate) {
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    if (rng() < discoveryRate) { out[i] = -1; continue; }
    const r = rng();
    let star = r < RARITY_P[3] ? 3 : r < RARITY_P[3] + RARITY_P[2] ? 2 : 1;
    let list = L.byStar[star];
    if (!list.length) list = L.byStar[1].length ? L.byStar[1] : L.byStar[2].length ? L.byStar[2] : L.byStar[3];
    out[i] = list[Math.floor(rng() * list.length)];
  }
  return out;
}

function flagsOf(L, st, gi) {
  const s = groupStats(L, st, gi);
  return { any: s.any, complete: s.complete, all5: s.all5 };
}

function msgsBetween(pre, post) {
  const m = [];
  if (!pre.any && post.any) m.push('first');
  if (!pre.complete && post.complete) m.push('complete');
  if (!pre.all5 && post.all5) m.push('all5');
  return m;
}

// 뽑기 결과를 상태에 반영하고 '뽑기 후 처리 화면'의 순회 목록을 만든다.
// 순회: 카드가 나온 그룹을 가장 깊은 계층부터 한 계층씩 위로. 그룹이 컴플리트되거나
// 연결 카드 성급이 오르면 바로 다음 차례로 부모 그룹에 가서 보여 준다(연쇄).
export function resolvePull(L, st, draws) {
  const before = lineageStats(L, st);
  const counts = new Map();
  const firstOrder = [];
  let silver = 0;
  for (const ci of draws) {
    if (ci < 0) { silver++; continue; }
    if (!counts.has(ci)) { counts.set(ci, 0); firstOrder.push(ci); }
    counts.set(ci, counts.get(ci) + 1);
  }

  // 결과 요약 (성급별 장수와 신규, 3성 카드 목록)
  const summary = { n: draws.length, silver, byStar: { 1: { n: 0, nw: 0 }, 2: { n: 0, nw: 0 }, 3: { n: 0, nw: 0 } }, three: [] };
  for (const ci of firstOrder) {
    const star = L.cards[ci].s;
    const cnt = counts.get(ci);
    const isNew = st.stars[ci] === 0;
    summary.byStar[star].n += cnt;
    if (isNew) summary.byStar[star].nw++;
    if (star === 3) summary.three.push({ ci, cnt, isNew });
  }

  const drawnGroups = [...new Set(firstOrder.map((ci) => L.cards[ci].g))];
  drawnGroups.sort((a, b) => L.groups[b].depth - L.groups[a].depth || a - b);

  const visits = [];
  const rewards = { pieces: 0, gold: 0, silver, dia: 0, lineageComplete: false, completedGroups: [] };

  const onGroupChange = (gi, pre, post) => {
    const msgs = msgsBetween(pre, post);
    if (msgs.includes('complete')) {
      rewards.pieces++;
      rewards.completedGroups.push(gi);
      if (gi === 0) {
        // 작은 계통·시작 계통 컴플리트는 계통 뽑기 조각 20개, 큰 계통 전체 컴플리트는 금색 티켓 1장
        rewards.lineageComplete = true;
        rewards.completeKind = L.sub ? 'start' : L.size === 'small' ? 'small' : 'large';
        if (rewards.completeKind === 'large') rewards.gold++;
        else rewards.pieces += SMALL_COMPLETE_PIECES;
      }
    }
    return msgs;
  };

  const chainUp = (child) => {
    while (L.groups[child].parent >= 0) {
      const p = L.groups[child].parent;
      const cc = L.groups[child].conn;
      const target = connTarget(L, st, child);
      const cur = st.stars[cc];
      if (target <= cur) break;
      const pre = flagsOf(L, st, p);
      st.stars[cc] = target;
      const post = flagsOf(L, st, p);
      visits.push({
        g: p, kind: 'chain', from: child,
        changes: [{ ci: cc, conn: true, isNew: cur === 0, s0: cur, sh0: 0, s1: target, sh1: 0, gain: 0, dia: 0, cnt: 0 }],
        msgs: onGroupChange(p, pre, post),
      });
      child = p;
    }
  };

  for (const gi of drawnGroups) {
    const pre = flagsOf(L, st, gi);
    const changes = [];
    for (const ci of L.groups[gi].cards) {
      if (!counts.has(ci)) continue;
      const cnt = counts.get(ci);
      const natal = L.cards[ci].s;
      const s0 = st.stars[ci], sh0 = st.shards[ci];
      const isNew = s0 === 0;
      let k = cnt, gain = 0, dia = 0;
      if (isNew) { st.stars[ci] = natal; st.shards[ci] = 0; k--; }
      while (k > 0) {
        if (st.stars[ci] >= 5) dia += MAX_DIA[natal];
        else { gain += DUP_SHARDS[natal]; addShards(st, ci, DUP_SHARDS[natal]); }
        k--;
      }
      st.dia += dia;
      rewards.dia += dia;
      changes.push({ ci, conn: false, cnt, isNew, s0, sh0, s1: st.stars[ci], sh1: st.shards[ci], gain, dia });
    }
    const post = flagsOf(L, st, gi);
    visits.push({ g: gi, kind: 'draw', changes, msgs: onGroupChange(gi, pre, post) });
    chainUp(gi);
  }

  const after = lineageStats(L, st);
  return { draws, summary, visits, rewards, before, after };
}

// ------------------------------------------------------------ 다이아몬드 변환 (도감)
export function convertUnit(L, ci) { return DIA_PER_SHARD[L.cards[ci].s] || 0; }

export function maxConvert(L, st, ci) {
  const unit = convertUnit(L, ci);
  if (!unit || st.stars[ci] === 0 || st.stars[ci] >= 5) return 0;
  const byNeed = shardsTo5(st, ci) * unit;
  const byHave = Math.floor(st.dia / unit) * unit;
  return Math.min(byNeed, byHave);
}

// v0.9: 계통의 모든 카드를 5성으로 만드는 데 드는 다이아몬드.
// 변환은 얻은 일반 카드만 되므로, 못 얻은 일반 카드가 있으면 할 수 없다(연결 카드는 자식이 모두 5성이면 따라서 5성).
export function allTo5(L, st) {
  let cost = 0, missing = 0, left = 0;
  L.cards.forEach((c, ci) => {
    if (c.c >= 0) return;
    const s = st.stars[ci];
    if (s === 0) { missing++; return; }
    if (s < 5) { left++; cost += shardsTo5(st, ci) * convertUnit(L, ci); }
  });
  return { cost, missing, left, possible: missing === 0 && left > 0 && st.dia >= cost };
}

// 모든 카드를 한 번에 5성으로 (allTo5가 possible일 때만). 쓴 다이아와 돌파한 카드 수를 돌려준다
export function convertAllTo5(L, st) {
  const a = allTo5(L, st);
  if (!a.possible) return null;
  let spent = 0, cards = 0;
  L.cards.forEach((c, ci) => {
    if (c.c >= 0 || st.stars[ci] >= 5) return;
    const amt = shardsTo5(st, ci) * convertUnit(L, ci);
    if (convertDiamonds(L, st, ci, amt)) { spent += amt; cards++; }
  });
  return { spent, cards };
}

// amount는 단위(unit)의 배수. 돌파와 연결 카드 성급 상승(아래 계층부터)을 돌려준다.
export function convertDiamonds(L, st, ci, amount) {
  const unit = convertUnit(L, ci);
  if (!unit || amount <= 0 || amount % unit || amount > maxConvert(L, st, ci)) return null;
  const s0 = st.stars[ci], sh0 = st.shards[ci];
  const gain = amount / unit;
  st.dia -= amount;
  addShards(st, ci, gain);
  const upgrades = [];
  let child = L.cards[ci].g;
  while (L.groups[child].parent >= 0) {
    const cc = L.groups[child].conn;
    const target = connTarget(L, st, child);
    if (target <= st.stars[cc]) break;
    upgrades.push({ ci: cc, from: st.stars[cc], to: target });
    st.stars[cc] = target;
    child = L.groups[child].parent;
  }
  return { ci, s0, sh0, s1: st.stars[ci], sh1: st.shards[ci], gain, upgrades };
}

// 조각 gain개를 (s0, sh0)에서 더할 때의 막대 구간들 (연출용)
// [{star, need, from, to, breakthrough}] — to가 need에 닿으면 돌파
export function shardSegments(s0, sh0, gain) {
  const segs = [];
  let s = s0, sh = sh0, left = gain;
  while (left > 0 && s < 5) {
    const need = NEED[s];
    const room = need - sh;
    const take = Math.min(room, left);
    segs.push({ star: s, need, from: sh, to: sh + take, breakthrough: take === room });
    left -= take;
    if (take === room) { s++; sh = 0; } else { sh += take; }
  }
  return segs;
}

// ------------------------------------------------------------ 계통 개방
export function lockedIds(save, allIds) {
  return allIds.filter((id) => !save.opened.includes(id));
}

export function canOpenRandom(save, allIds) {
  const anyLocked = lockedIds(save, allIds).length > 0;
  return {
    silver: anyLocked && save.tickets.silver >= 1,
    pieces: anyLocked && save.tickets.pieces >= PIECES_PER_OPEN,
  };
}

export function openLineage(save, id, via) {
  if (save.opened.includes(id)) return false;
  if (via === 'gold') { if (save.tickets.gold < 1) return false; save.tickets.gold--; }
  else if (via === 'silver') { if (save.tickets.silver < 1) return false; save.tickets.silver--; }
  else if (via === 'pieces') { if (save.tickets.pieces < PIECES_PER_OPEN) return false; save.tickets.pieces -= PIECES_PER_OPEN; }
  save.opened.push(id);
  return true;
}

export function openRandom(save, allIds, via, rng) {
  const locked = lockedIds(save, allIds);
  if (!locked.length) return null;
  const id = locked[Math.floor(rng() * locked.length)];
  return openLineage(save, id, via) ? id : null;
}

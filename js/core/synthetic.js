// 개발용: 약 4,000장 규모의 시험 계통을 만든다(세계 지리처럼 큰 계통에서 계통수·연출이 버티는지 보기 위함).
// 데이터 파일 없이 실행 중에 만들고, 카드 그림은 가축 동물 계통의 그림 시트를 돌려 쓴다.
export const BIG_TEST_ID = 'bigtest';

export function makeBigTest(spriteFrom) {
  let seed = 20261127;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const groups = [], cards = [];
  const nSprites = spriteFrom.cards.length;
  const addGroup = (name, parent, conn, depth) => {
    groups.push({ n: name, e: `Test ${name}`, i: '시험용 그룹', parent, conn, depth, cards: [] });
    return groups.length - 1;
  };
  const addCard = (name, g, child = -1) => {
    const ci = cards.length;
    cards.push({ k: `t${ci}`, n: name, e: `Test card ${ci}`, i: '시험', g, c: child, s: 1, p: ci % nSprites,
      t: [`시험 계통의 카드 ${name}.`, '분류: 대형 시험 계통.', '성능 확인용으로 자동 생성한 카드.'] });
    groups[g].cards.push(ci);
    return ci;
  };
  const child = (pg, name, depth) => {
    const cc = addCard(name, pg);
    const gi = addGroup(name, pg, cc, depth);
    cards[cc].c = gi;
    return gi;
  };
  const root = addGroup('대형 시험 계통', -1, -1, 0);
  for (let a = 1; a <= 8; a++) {
    const g1 = child(root, `시험 ${a}`, 1);
    const n2 = ri(5, 7);
    for (let b = 1; b <= n2; b++) {
      const g2 = child(g1, `시험 ${a}-${b}`, 2);
      const n3 = ri(5, 7);
      for (let c = 1; c <= n3; c++) {
        const g3 = child(g2, `시험 ${a}-${b}-${c}`, 3);
        const leaf = ri(10, 20);
        for (let d = 1; d <= leaf; d++) addCard(`카드 ${a}-${b}-${c}-${d}`, g3);
      }
      for (let d = 1; d <= 2; d++) addCard(`카드 ${a}-${b}-${d}`, g2);
    }
  }
  // 태생 성급 3% / 10% / 87%
  const normal = cards.map((c, i) => (c.c < 0 ? i : -1)).filter((i) => i >= 0);
  for (let i = normal.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [normal[i], normal[j]] = [normal[j], normal[i]]; }
  const n3 = Math.round(normal.length * 0.03), n2 = Math.round(normal.length * 0.10);
  normal.forEach((ci, j) => { cards[ci].s = j < n3 ? 3 : j < n3 + n2 ? 2 : 1; });
  return {
    id: BIG_TEST_ID, name: '대형 시험 계통', en: 'Large Test Lineage',
    desc: `개발용 시험 계통. 일반 카드 ${normal.length.toLocaleString('ko-KR')}장, 그룹 ${groups.length}개.`,
    flavor: '큰 계통에서 계통수와 뽑기 연출이 버티는지 보기 위한 계통입니다.',
    groups, cards, sprite: spriteFrom.sprite,
  };
}

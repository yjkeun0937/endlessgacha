// 음 이름과 화음 이름 (배경음악 악보 공용)
export const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);

// 'C4' → 60
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`음 이름 오류: ${name}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1]] + acc(m[2]);
}

// 'Bbmaj7' → { root: 10, ints: [0,4,7,11], pcs: [...] }
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9] };
export function chord(name) {
  const m = /^([A-G])([#b]?)(maj7|m7|m6|m|7|6|)$/.exec(name);
  if (!m) throw new Error(`화음 이름 오류: ${name}`);
  const root = (PC[m[1]] + acc(m[2]) + 12) % 12;
  return { name, root, ints: QUAL[m[3]], pcs: QUAL[m[3]].map((x) => (root + x) % 12) };
}

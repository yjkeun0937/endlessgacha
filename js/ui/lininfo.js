// 계통 정보 (뽑기 화면 오른쪽 패널과 도감 화면 ‘계통 정보’ 상자가 함께 쓴다)
import { h, icons, avgStars, n } from './dom.js';
import { lineageStats } from '../core/game.js';

// 카드 수·평균 성급·그룹·포인트재화 표. compact = 도감 상자용(조금 작게)
export function lineageStatsEl(L, st, { compact = false } = {}) {
  const s = lineageStats(L, st);
  return h('div', { class: `stats${compact ? ' compact' : ''}` },
    h('div', { class: 'k' }, '카드'),
    h('div', { class: 'v num' }, `${n(s.owned)} / ${n(s.total)}장`, h('span', { class: 'sub' }, `일반 ${n(s.normalOwned)} / ${n(s.normal)} · 연결 ${n(s.connOwned)} / ${n(s.conn)}`)),
    h('div', { class: 'k' }, '평균 성급'),
    h('div', { class: 'v' }, avgStars(s.avg, compact ? 24 : 30)),
    h('div', { class: 'k' }, '그룹'),
    h('div', { class: 'v num' }, `전체 ${n(s.groups)} · 컴플리트 ${n(s.groupsComplete)} · 빈 그룹 ${n(s.groupsEmpty)}`),
    h('div', { class: 'k' }, '포인트재화'),
    h('div', { class: 'v num', style: { display: 'flex', alignItems: 'center', gap: '10px' } }, icons.gem(compact ? 24 : 28), n(st.dia)));
}

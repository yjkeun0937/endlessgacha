// 게임 규칙 상수 (기획서 '재화', '성급과 조각', '뽑기 시스템')

export const VERSION = '0.13';

// 골드코인: 0.01 단위 정수로 다룬다. 10초당 1개 = 0.1초당 0.01(=1 단위)
export const COIN_UNIT = 100;          // 코인 1개 = 100 단위
export const COIN_MAX = 8000 * COIN_UNIT;
export const TICK_MS = 100;            // 0.1초 눈금

export const PULL_SIZES = [1, 10, 100, 200, 500];

// 등장 확률(성급을 먼저 정하고 그 성급 안에서 균등)
export const RARITY_P = { 3: 0.03, 2: 0.10, 1: 0.87 };

// 돌파에 필요한 조각: NEED[s] = s성 → s+1성
export const NEED = [0, 30, 50, 100, 200];
// 중복 1장당 조각
export const DUP_SHARDS = { 1: 60, 2: 15, 3: 6 };
// MAX(5성) 카드 중복 1장당 다이아몬드
export const MAX_DIA = { 1: 10, 2: 3, 3: 1 };
// 다이아몬드 → 조각 1개 (대상 카드의 태생 성급 기준)
export const DIA_PER_SHARD = { 1: 40, 2: 80, 3: 200 };

export const DISCOVERY_RATE = 0.00001;   // 0.001%
export const PIECES_PER_OPEN = 100;      // 계통 뽑기 조각 100개 = 무작위 계통 1개

export const START_LINEAGE = 'livestock';

// v0.12 계통 크기: 작은 계통(100~500장)은 처음부터 전체, 큰 계통(1,000~5,000장)은 시작 계통(200~500장)부터.
// 작은 계통이나 시작 계통을 컴플리트하면 계통 뽑기 조각 20개(큰 계통 전체 컴플리트는 금색 티켓 1장)
export const SMALL_COMPLETE_PIECES = 20;

// 별의 색 (기획서 '별의 색' 가안 값)
export const STAR_COLORS = {
  0: { line: '#8C9199', fill: '#C8CCD2', tint: '#ECEEF1', name: '회색' },
  1: { line: '#8C9199', fill: '#C8CCD2', tint: '#ECEEF1', name: '회색' },
  2: { line: '#12A845', fill: '#7EE3A0', tint: '#E2F6E8', name: '녹색' },
  3: { line: '#1D5FE6', fill: '#86AEF8', tint: '#E3ECFD', name: '파란색' },
  4: { line: '#8B1FE6', fill: '#C98CF8', tint: '#EFE3FB', name: '보라색' },
  5: { line: '#F07800', fill: '#FFC07A', tint: '#FFF0DF', name: '주황색' },
};

// 성급 값(소수 가능) → 색 단계. 2 미만 회색, 2~3 녹색, 3~4 파랑, 4~5 보라, 5 주황
export function starTier(v) {
  if (v >= 5) return 5;
  if (v >= 4) return 4;
  if (v >= 3) return 3;
  if (v >= 2) return 2;
  return 1;
}

// 골드코인 잔량 계산 (기획서 '재화' 구현 참고)
// 잔량은 0.01 단위 정수로 저장하고, '기준 시각과 그때의 값'으로 계산한다.
// 현재 값 = min(최대, 기준 값 + (지금의 0.1초 눈금 − 기준 시각의 0.1초 눈금))
import { COIN_MAX, COIN_UNIT, TICK_MS } from './rules.js';

export const tickOf = (ms) => Math.floor(ms / TICK_MS);

export function newCoin(nowMs, value = COIN_MAX) {
  return { base: Math.min(COIN_MAX, value), tick: tickOf(nowMs) };
}

export function coinNow(coin, nowMs) {
  const v = coin.base + (tickOf(nowMs) - coin.tick);
  return Math.max(0, Math.min(COIN_MAX, v));
}

// 뽑기 n회: 현재 값을 먼저 구하고, 기준 값을 '현재 − 쓴 양', 기준 시각을 지금으로 바꾼다.
// 최대치에서 뽑아도 기준 시각이 지금으로 바뀌므로 다음 0.1초 경계부터 오른다.
export function spendCoins(coin, nowMs, pulls) {
  const cur = coinNow(coin, nowMs);
  const cost = pulls * COIN_UNIT;
  if (cost > cur) return null;
  return { base: cur - cost, tick: tickOf(nowMs) };
}

// 개발 도구용: 잔량을 값으로 바로 정한다
export function setCoins(nowMs, units) {
  return { base: Math.max(0, Math.min(COIN_MAX, Math.round(units))), tick: tickOf(nowMs) };
}

export const wholeCoins = (units) => Math.floor(units / COIN_UNIT);

const nf = new Intl.NumberFormat('ko-KR');
export function formatWhole(units) { return nf.format(wholeCoins(units)); }
export function formatPrecise(units) {
  const whole = Math.floor(units / COIN_UNIT);
  const frac = String(units % COIN_UNIT).padStart(2, '0');
  return `${nf.format(whole)}.${frac}`;
}
export const formatMax = () => nf.format(COIN_MAX / COIN_UNIT);

// 다음 0.1초 경계까지 남은 밀리초 (화면 갱신용)
export function msToNextTick(nowMs) {
  return TICK_MS - (nowMs % TICK_MS);
}

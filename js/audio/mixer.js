// 게임 안의 소리 문맥 (v0.10): 효과음과 배경음악이 같은 AudioContext와 출력 경로를 쓴다.
// 브라우저 정책상 첫 터치·클릭·키 입력 뒤부터 소리가 난다. 화면(탭)이 가려지면 소리를 멈춘다.
import { buildChain, duckAt, volGain } from './chain.js';

let ctx = null;
let chain = null;
let unlocked = false;
const unlockFns = [];
const vol = { bgm: 0.7, sfx: 1 };

export function audioCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    chain = buildChain(ctx);
    applyVolumes();
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend();
      else if (unlocked) ctx.resume();
    });
  }
  if (unlocked && ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return ctx;
}

export function sfxOut() { return audioCtx() ? chain.sfx : null; }
export function bgmOut() { return audioCtx() ? chain.bgm : null; }
export const isUnlocked = () => unlocked;

// 첫 입력 때 소리를 깨운다. fn은 깨어난 뒤(이미 깨어 있으면 바로) 불린다.
export function onUnlock(fn) {
  if (unlocked) fn(); else unlockFns.push(fn);
}
export function primeAudio() {
  const wake = () => {
    const a = audioCtx();
    if (!a) return;
    const done = () => {
      if (unlocked) return;
      unlocked = true;
      ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.removeEventListener(e, wake, true));
      unlockFns.splice(0).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    };
    if (a.state === 'running') done();
    else a.resume().then(done, () => {});
  };
  ['pointerdown', 'keydown', 'touchend'].forEach((e) => window.addEventListener(e, wake, true));
}

// 음량: 0~1 (설정 화면의 막대)
export function setVolumes({ bgm, sfx }) {
  if (bgm !== undefined) vol.bgm = bgm;
  if (sfx !== undefined) vol.sfx = sfx;
  applyVolumes();
}
function applyVolumes() {
  if (!chain) return;
  const t = ctx.currentTime;
  chain.bgm.gain.setTargetAtTime(volGain(vol.bgm), t, 0.03);
  chain.sfx.gain.setTargetAtTime(volGain(vol.sfx), t, 0.03);
}

// 큰 효과음(짜잔 등)이 날 때 배경음악을 잠깐 줄인다
export function duck(depth = 0.4, hold = 1.0) {
  if (!ctx || !unlocked) return;
  duckAt(chain, ctx.currentTime, depth, hold);
}

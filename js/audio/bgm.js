// 배경음악 (v0.10): 화면에 맞는 곡을 고르고 재생기를 돌린다.
// 곡은 다음 박에서 바뀐다(js/audio/sequencer.js). 처음에는 첫 입력 뒤 1초 남짓에 걸쳐 커진다.
import { SCREEN_TRACK, TRACKS, DEFAULT_THEME, themeOk } from '../core/music.js';
import { Sequencer } from './sequencer.js';
import { audioCtx, bgmOut, onUnlock } from './mixer.js';

let enabled = true;
let theme = DEFAULT_THEME; // v0.11: 배경 음악 테마
let want = 'title';     // 화면이 고른 곡
let override = null;    // 개발 도구에서 고른 곡 (null이면 화면을 따름)
let seq = null;
let timer = null;

const track = () => override || want;

function start() {
  if (!enabled || seq) return;
  const ctx = audioCtx();
  if (!ctx) return;
  seq = new Sequencer(ctx, bgmOut(), { seed: (Math.random() * 1e9) | 0, theme });
  seq.start(track(), ctx.currentTime + 0.08);
  timer = setInterval(() => { if (seq) seq.pump(ctx.currentTime, ctx.currentTime + 0.2); }, 25);
  seq.pump(ctx.currentTime, ctx.currentTime + 0.2);
}

function stop() {
  if (!seq) return;
  const ctx = audioCtx();
  seq.stop(ctx.currentTime, 0.5);
  seq = null;
  // 줄어드는 동안은 이미 예약한 소리만 나면 되므로 바로 시계를 멈춘다
  clearInterval(timer);
  timer = null;
}

export function initBgm(on, themeId = DEFAULT_THEME) {
  enabled = on;
  theme = themeOk(themeId) ? themeId : DEFAULT_THEME;
  onUnlock(() => start());
}

// 테마 바꾸기: 지금 곡을 0.5초에 걸쳐 줄이고, 새 테마의 같은 화면 곡을 처음부터 튼다
export function setBgmTheme(themeId) {
  if (!themeOk(themeId) || themeId === theme) return;
  theme = themeId;
  if (seq) { stop(); start(); }
}
export const bgmTheme = () => theme;

export function setBgmEnabled(on) {
  enabled = on;
  if (on) onUnlock(() => start()); else stop();
}

// 화면 이름(app.go의 name)으로 곡 고르기. 표에 없는 화면이면 지금 곡을 이어 간다.
export function bgmForScreen(name) {
  const t = SCREEN_TRACK[name];
  if (!t) return;
  want = t;
  if (seq) seq.setTrack(track());
}

export function setBgmOverride(name) {
  override = name && TRACKS[name] ? name : null;
  if (seq) seq.setTrack(track());
}
export const bgmOverride = () => override;
export const bgmNow = () => (seq ? seq.position() : null);

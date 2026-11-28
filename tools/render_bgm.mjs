// 배경음악 미리 듣기 파일 만들기 (v0.10, 테마는 v0.11)
// 게임과 같은 악보·악기·재생기로 OfflineAudioContext에 연주해 WAV로 쓴다.
//   npm i --no-save node-web-audio-api
//   node tools/render_bgm.mjs [출력 폴더=out/bgm] [테마...]
//   (BARS_X=2 이면 곡마다 두 바퀴, 기본 한 바퀴)
// 테마마다 화면별 4곡과, 화면을 옮겨 다니는 전환 예시를 만든다.
// 끝에 최고 음량(peak)과 평균 음량(RMS)을 dBFS로 보여 준다.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { OfflineAudioContext } from 'node-web-audio-api';
import { BARS, THEMES, themeTrack } from '../js/core/music.js';
import { Sequencer } from '../js/audio/sequencer.js';
import { buildChain } from '../js/audio/chain.js';

const SR = 44100;
const outDir = process.argv[2] || 'out/bgm';
const onlyThemes = process.argv.slice(3);
mkdirSync(outDir, { recursive: true });

let theme = 'classic';
const barSec = (track) => { const T = themeTrack(theme, track); return (60 / T.bpm / 4) * T.steps; };

// plan: [[곡, 마디 수], ...] 차례로 바꿔 가며 연주
async function render(plan, tail = 2.5) {
  const total = plan.reduce((s, [tr, bars]) => s + bars * barSec(tr), 0) + tail + 0.2;
  const ctx = new OfflineAudioContext(2, Math.ceil(total * SR), SR);
  const chain = buildChain(ctx);
  const seq = new Sequencer(ctx, chain.bgm, { seed: 7, theme });
  let t = 0.1;
  seq.start(plan[0][0], t, 0.3);
  for (let i = 0; i < plan.length; i++) {
    const [tr, bars] = plan[i];
    if (i > 0) seq.setTrack(tr);
    const t0 = t;
    t += bars * barSec(tr);
    // 미리 예약하므로 '지금'은 예약을 시작하는 시각
    for (let u = t0; u < t; u += 1) seq.pump(u, Math.min(t, u + 1));
  }
  seq.stop(t, 0.4);
  return ctx.startRendering();
}

function stats(buf) {
  let peak = 0, sum = 0, n = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < d.length; i++) { const x = Math.abs(d[i]); if (x > peak) peak = x; sum += d[i] * d[i]; n++; }
  }
  const db = (x) => (20 * Math.log10(x)).toFixed(1);
  return { peak: db(peak), rms: db(Math.sqrt(sum / n)) };
}

function wav(buf) {
  const ch = buf.numberOfChannels, len = buf.length;
  const out = Buffer.alloc(44 + len * ch * 2);
  out.write('RIFF', 0); out.writeUInt32LE(36 + len * ch * 2, 4); out.write('WAVE', 8);
  out.write('fmt ', 12); out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(ch, 22);
  out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * ch * 2, 28); out.writeUInt16LE(ch * 2, 32); out.writeUInt16LE(16, 34);
  out.write('data', 36); out.writeUInt32LE(len * ch * 2, 40);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, data[c][i])) * 32767), o); o += 2; }
  return out;
}

const X = Number(process.env.BARS_X || 1);
const jobs = [
  ['1-title', [['title', BARS * X]]],
  ['2-pull', [['pull', BARS * X]]],
  ['3-draw', [['draw', BARS * X]]],
  ['4-book', [['book', BARS * X]]],
  // 시작 → 뽑기 → 연출 → 뽑기 → 도감 → 시작
  ['5-transitions', [['title', 6], ['pull', 4.5], ['draw', 6], ['pull', 3.25], ['book', 5], ['title', 4]]],
];
const only = process.env.ONLY;
for (const th of THEMES) {
  if (onlyThemes.length && !onlyThemes.includes(th.id)) continue;
  theme = th.id;
  for (const [name, plan] of jobs) {
    if (only && !name.includes(only)) continue;
    const buf = await render(plan);
    const s = stats(buf);
    writeFileSync(join(outDir, `${th.id}-${name}.wav`), wav(buf));
    console.log(`${th.id} ${name}: ${(buf.length / SR).toFixed(1)}초, peak ${s.peak} dBFS, RMS ${s.rms} dBFS`);
  }
}

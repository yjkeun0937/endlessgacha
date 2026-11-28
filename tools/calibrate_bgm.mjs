// 배경음악 테마 음량 맞추기 (v0.11)
// 테마·곡·파트마다 혼자 연주해 평균 음량(RMS)을 재고, 목표 음량이 되는 파트 이득을 js/audio/mixtable.js에 쓴다.
//   npm i --no-save node-web-audio-api
//   node tools/calibrate_bgm.mjs
// 악보(js/core/themes.js)나 악기(js/audio/presets.js)를 고치면 다시 돌린다. 원래 곡(classic)은 손으로 맞춘 값을 쓴다.
import { writeFileSync } from 'node:fs';
import { OfflineAudioContext } from 'node-web-audio-api';
import { BARS, TRACK_NAMES, themeTrack } from '../js/core/music.js';
import { SCORES } from '../js/core/themes.js';
import { Sequencer } from '../js/audio/sequencer.js';

// 목표 RMS (dBFS, 잔향 포함). 뽑기 곡은 후보 때 귀로 고른 균형, 도감은 2 dB쯤 조용히.
const BASE = {
  swing: { lead: -23, harm: -29, bass: -25.5, drums: -28 },
  parade: { lead: -23, dbl: -27, harm: -28, bass: -25, drums: -25 },
  stars: { lead: -23, harm: -28, bass: -27, drums: -27 },
  adventure: { lead: -23, harm: -28, bass: -26, drums: -26.5 },
  arcade: { lead: -22.5, harm: -28.5, bass: -24.5, drums: -25.5 },
};
const BOOK = { lead: -24.5, harm: -29.5, bass: -29.5 };

const SR = 22050;
async function soloRms(theme, track, part) {
  const T = themeTrack(theme, track);
  const sec = BARS * T.steps * (60 / T.bpm / 4);
  const ctx = new OfflineAudioContext(1, Math.ceil((sec + 1) * SR), SR);
  const seq = new Sequencer(ctx, ctx.destination, { seed: 5, theme, solo: part, unity: true });
  seq.start(track, 0.05, 0.001);
  for (let u = 0; u < sec; u += 1) seq.pump(u, Math.min(sec, u + 1));
  const b = await ctx.startRendering();
  const d = b.getChannelData(0);
  let s = 0;
  for (const x of d) s += x * x;
  return 10 * Math.log10(s / d.length);
}

const out = {};
for (const S of SCORES) {
  out[S.id] = {};
  for (const track of TRACK_NAMES) {
    const parts = themeTrack(S.id, track).parts;
    const tgt = track === 'book' ? BOOK : BASE[S.id];
    const row = {};
    for (const p of parts) {
      const r = await soloRms(S.id, track, p);
      row[p] = +(10 ** ((tgt[p] - r) / 20)).toFixed(3);
    }
    out[S.id][track] = row;
    console.log(S.id, track, JSON.stringify(row));
  }
}
const body = Object.entries(out).map(([id, tr]) => `  ${id}: {\n${Object.entries(tr).map(([t, r]) => `    ${t}: ${`{ ${Object.entries(r).map(([k, v]) => `${k}: ${v}`).join(', ')} }`},`).join('\n')}\n  },`).join('\n');
writeFileSync(new URL('../js/audio/mixtable.js', import.meta.url), `// tools/calibrate_bgm.mjs가 만든다. 손으로 고치지 말 것.\n// 테마 → 곡 → 파트 이득 (목표 음량에 맞춘 값)\nexport const AUTO_MIX = {\n${body}\n};\n`);

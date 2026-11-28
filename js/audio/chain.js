// 소리 출력 경로 (v0.10). DOM을 쓰지 않아 미리 듣기 파일 만들기에서도 쓴다.
//   배경음악 → bgm(음량) → duck(효과음 때 잠깐 줄임) ┐
//   효과음   → sfx(음량) ──────────────────────────┴→ 스피커
// 압축기는 쓰지 않는다(Web Audio 압축기는 음량을 자동으로 올려 오히려 넘친다). 대신 곡마다 여유를 두고 맞췄다:
// 배경음악 음량 100%에서 최고 -2 dBFS 안팎.
export function buildChain(ctx) {
  const comp = ctx.destination;
  const duck = ctx.createGain();
  duck.connect(comp);
  const bgm = ctx.createGain();
  bgm.connect(duck);
  const sfx = ctx.createGain();
  sfx.connect(comp);
  return { comp, duck, bgm, sfx };
}

// 배경음악을 depth 비율로 줄였다가 hold초 뒤 되돌린다
export function duckAt(chain, t, depth = 0.4, hold = 1.0) {
  const g = chain.duck.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(depth, t, 0.03);
  g.setTargetAtTime(1, t + hold, 0.3);
}

// 음량 0~1 → 이득 (귀에 고르게 들리도록 제곱)
export const volGain = (v) => Math.max(0, Math.min(1, v)) ** 2;

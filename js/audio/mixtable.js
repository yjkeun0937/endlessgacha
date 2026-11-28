// tools/calibrate_bgm.mjs가 만든다. 손으로 고치지 말 것.
// 테마 → 곡 → 파트 이득 (목표 음량에 맞춘 값)
export const AUTO_MIX = {
  swing: {
    title: { lead: 0.51, harm: 0.385 },
    pull: { lead: 0.505, harm: 0.366, bass: 0.253 },
    draw: { lead: 0.507, harm: 0.367, bass: 0.253, drums: 1.365 },
    book: { lead: 0.483, harm: 0.528, bass: 0.115 },
  },
  parade: {
    title: { lead: 0.883, harm: 2.325, dbl: 1.164 },
    pull: { lead: 0.875, harm: 2.214, dbl: 1.13, bass: 0.349 },
    draw: { lead: 0.875, harm: 2.215, dbl: 1.131, bass: 0.349, drums: 0.784 },
    book: { lead: 0.576, harm: 0.632, bass: 0.112 },
  },
  stars: {
    title: { lead: 0.695, harm: 1.714 },
    pull: { lead: 0.655, harm: 1.587, bass: 0.15 },
    draw: { lead: 0.668, harm: 1.598, bass: 0.15, drums: 0.995 },
    book: { lead: 0.671, harm: 2.321, bass: 0.117 },
  },
  adventure: {
    title: { lead: 0.633, harm: 1.621 },
    pull: { lead: 0.633, harm: 1.515, bass: 0.182 },
    draw: { lead: 0.636, harm: 1.517, bass: 0.182, drums: 0.815 },
    book: { lead: 0.623, harm: 0.716, bass: 0.11 },
  },
  arcade: {
    title: { lead: 1.047, harm: 1.54 },
    pull: { lead: 1.027, harm: 1.467, bass: 0.417 },
    draw: { lead: 1.03, harm: 1.468, bass: 0.416, drums: 0.615 },
    book: { lead: 0.609, harm: 2.076, bass: 0.112 },
  },
};

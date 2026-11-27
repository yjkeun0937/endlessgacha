// 화면 비율과 방향
// 데스크탑: 16:9(1600×900 논리 크기)로 고정하고 창 안에 맞춘다.
// 스마트폰(터치 기기): 높이 900 기준으로 기기 화면 비율을 따르고, 세로로 들면 90도 돌려 가로 배치를 유지한다.
export function setupStage(app, viewport, stage) {
  const view = { scale: 1, rotated: false, W: 1600, H: 900, tx: 0, ty: 0, mobile: false };
  const listeners = new Set();

  function layout() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const mobile = window.matchMedia('(pointer: coarse)').matches && Math.min(vw, vh) < 1100;
    const rotated = mobile && vh > vw;
    const sw = rotated ? vh : vw, sh = rotated ? vw : vh;
    const H = 900;
    let W = 1600;
    if (mobile) W = Math.round(Math.max(1200, Math.min(2100, (H * sw) / sh)));
    const s = Math.min(sw / W, sh / H);
    let tx, ty, tf;
    if (rotated) {
      tx = (vw + H * s) / 2; ty = (vh - W * s) / 2;
      tf = `translate(${tx}px, ${ty}px) rotate(90deg) scale(${s})`;
    } else {
      tx = (vw - W * s) / 2; ty = (vh - H * s) / 2;
      tf = `translate(${tx}px, ${ty}px) scale(${s})`;
    }
    const changed = W !== view.W;
    Object.assign(view, { scale: s, rotated, W, H, tx, ty, mobile });
    stage.style.width = `${W}px`;
    stage.style.height = `${H}px`;
    stage.style.transform = tf;
    if (changed) listeners.forEach((f) => f());
  }

  // 브라우저 좌표 → 무대(논리) 좌표
  view.toStage = (cx, cy) => {
    if (view.rotated) return { x: (cy - view.ty) / view.scale, y: (view.tx - cx) / view.scale };
    return { x: (cx - view.tx) / view.scale, y: (cy - view.ty) / view.scale };
  };
  // 브라우저 이동량 → 무대 이동량
  view.deltaToStage = (dx, dy) => (view.rotated ? { x: dy / view.scale, y: -dx / view.scale } : { x: dx / view.scale, y: dy / view.scale });
  view.onResize = (f) => { listeners.add(f); return () => listeners.delete(f); };

  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 120));
  layout();
  return view;
}

// 전체화면 + 가로 고정 시도 (지원하지 않는 환경에서는 조용히 넘어간다)
export async function toggleFullscreen() {
  const d = document;
  try {
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      const el = d.documentElement;
      await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen());
      try { await screen.orientation.lock('landscape'); } catch (e) { /* 미지원 */ }
    } else {
      await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen());
    }
  } catch (e) { /* 미지원 */ }
}

// 시작 화면: 가운데 로고·버전·골드코인(소수점 둘째 자리)·[뽑기][도감], 네 구석에 보조 버튼
import { h, svgEl, icons, coinLabel } from '../ui/dom.js';
import { toggleFullscreen } from '../ui/stage.js';

export function logoSvg() {
  // 기획서 로고 가안: ∞를 크게 두고 두 고리 안에 '무'와 '한', '뽑기'는 오른쪽 위 곡선 바깥에 곡선을 따라 휘게
  return svgEl(`<svg class="logo" viewBox="200 40 380 220" role="img" aria-label="무한뽑기">
    <defs>
      <linearGradient id="lg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#4C7BEA"/><stop offset="1" stop-color="#7A4FD8"/></linearGradient>
      <path id="arc" d="M445 92 C 490 74, 540 92, 556 132"/>
    </defs>
    <path d="M380 160C330 90 230 90 230 160C230 230 330 230 380 160C430 90 530 90 530 160C530 230 430 230 380 160Z" fill="none" stroke="url(#lg)" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="300" y="178" text-anchor="middle" font-size="52" font-weight="800" fill="#222">무</text>
    <text x="460" y="178" text-anchor="middle" font-size="52" font-weight="800" fill="#222">한</text>
    <text font-size="36" font-weight="800" fill="#222" letter-spacing="2"><textPath href="#arc" startOffset="6">뽑기</textPath></text>
  </svg>`);
}

export function startScreen(app, root) {
  root.classList.add('start');
  const coin = coinLabel(app, { precise: true, size: 34 });
  root.append(
    logoSvg(),
    h('div', { class: 'en' }, 'ENDLESS GACHA'),
    h('div', { class: 'ver' }, `v${app.version}`),
    coin.el,
    h('div', { class: 'main-btns' },
      h('button', { class: 'btn primary', onclick: () => app.go('pull') }, '뽑기'),
      h('button', { class: 'btn', onclick: () => app.go('book') }, '도감')),
    h('button', { class: 'btn small corner tl', onclick: () => app.go('credit') }, 'CREDIT'),
    h('button', { class: 'btn icon corner tr', title: '전체화면', onclick: toggleFullscreen }, icons.full()),
    h('button', { class: 'btn icon corner br', title: '설정', onclick: () => app.go('settings') }, icons.gear()),
    h('div', { class: 'corner bl' }), // 업적·트로피 자리 (기능 확장 후보, 비워 둠)
  );
  return { destroy: () => coin.off() };
}

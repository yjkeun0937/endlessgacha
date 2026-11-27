// 시작 화면: 가운데 로고·버전·골드코인(소수점 둘째 자리)·[뽑기][도감], 왼쪽 위 [설정][CREDIT], 오른쪽 위 전체화면
import { h, svgEl, icons, coinLabel } from '../ui/dom.js';
import { toggleFullscreen } from '../ui/stage.js';

export function logoSvg() {
  // 기획서 로고 가안: ∞를 크게 두고 두 고리 안에 '무'와 '한', '뽑기'는 오른쪽 위 곡선 바깥에 곡선을 따라 휘게.
  // v0.6: 보기 상자를 ∞의 가운데(x=380) 기준 좌우 대칭으로 잡아 ∞가 화면 한가운데 오게 한다.
  // v0.2: '뽑기'를 곡선을 따라 한 글자만큼 오른쪽으로 옮기고, 그 왼쪽에 1·2·3성 색 카드 3장을 겹쳐 둔다.
  const card = (x, y, rot, line, tint) =>
    `<g class="mini-card" transform="rotate(${rot} ${x + 9.5} ${y + 27})"><rect x="${x}" y="${y}" width="19" height="27" rx="3.4" fill="${tint}" stroke="${line}" stroke-width="2.2"/><rect x="${x + 4}" y="${y + 7}" width="11" height="9.5" rx="1.6" fill="#fff" stroke="${line}" stroke-width="1" opacity=".9"/></g>`;
  return svgEl(`<svg class="logo" viewBox="170 30 420 230" role="img" aria-label="무한뽑기">
    <defs>
      <linearGradient id="lg" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#4C7BEA"/><stop offset="1" stop-color="#7A4FD8"/></linearGradient>
      <path id="arc" d="M445 92 C 490 74, 532 84, 552 112 S 574 150, 584 166"/>
    </defs>
    <path d="M380 160C330 90 230 90 230 160C230 230 330 230 380 160C430 90 530 90 530 160C530 230 430 230 380 160Z" fill="none" stroke="url(#lg)" stroke-width="20" stroke-linejoin="round" stroke-linecap="round"/>
    <text x="300" y="178" text-anchor="middle" font-size="52" font-weight="800" fill="#222">무</text>
    <text x="460" y="178" text-anchor="middle" font-size="52" font-weight="800" fill="#222">한</text>
    ${card(433, 61, -24, '#8C9199', '#ECEEF1')}
    ${card(447, 56, -9, '#12A845', '#E2F6E8')}
    ${card(462, 57, 5, '#1D5FE6', '#E3ECFD')}
    <text font-size="36" font-weight="800" fill="#222" letter-spacing="-1"><textPath href="#arc" startOffset="42">뽑기</textPath></text>
  </svg>`);
}

export function startScreen(app, root) {
  root.classList.add('start');
  const coin = coinLabel(app, { precise: true, size: 34, showFull: true });
  root.append(
    logoSvg(),
    h('div', { class: 'en' }, 'ENDLESS GACHA'),
    h('div', { class: 'ver' }, `v${app.version}`),
    coin.el,
    h('div', { class: 'main-btns' },
      h('button', { class: 'btn primary', onclick: () => app.go('pull') }, '뽑기'),
      h('button', { class: 'btn', onclick: () => app.go('book') }, '도감')),
    h('div', { class: 'corner tlrow' },
      h('button', { class: 'btn icon', title: '설정', onclick: () => app.go('settings') }, icons.gear()),
      h('button', { class: 'btn', style: { fontSize: '18px' }, onclick: () => app.go('credit') }, 'CREDIT')),
    h('button', { class: 'btn icon corner tr', title: '전체화면', onclick: toggleFullscreen }, icons.full()),
    h('div', { class: 'corner bl' }), // 업적·트로피 자리 (기능 확장 후보, 비워 둠)
  );
  return { destroy: () => coin.off() };
}

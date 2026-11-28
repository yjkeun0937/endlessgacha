// 설정 화면: 소리 설정(v0.10)과, 개발 버전에서는 개발용 설정과 도구를 함께 둔다.
import { h, icons, toast, dialog, n } from '../ui/dom.js';
import { setCoins, coinNow } from '../core/coins.js';
import { COIN_MAX, COIN_UNIT, DISCOVERY_RATE } from '../core/rules.js';
import { rollDraws, resolvePull, lineageStats } from '../core/game.js';
import { setSoundEnabled, sfxFull } from '../ui/fx.js';
import { setVolumes } from '../audio/mixer.js';
import { setBgmEnabled, setBgmOverride, bgmOverride, bgmNow, setBgmTheme } from '../audio/bgm.js';
import { BARS, THEMES, DEFAULT_THEME } from '../core/music.js';

export function settingsScreen(app, root) {
  const page = h('div', { class: 'page' });
  let cleanup = () => {};
  root.append(
    h('div', { class: 'topbar' }, h('button', { class: 'btn small', onclick: () => app.go('start') }, icons.home(22), '홈'),
      h('b', { style: { fontSize: '24px' } }, '설정')),
    page);

  // v0.12 게임 초기화: 두 번 확인한 뒤 저장을 지우고 다시 불러온다
  async function resetGame() {
    const ok = await dialog(app, '게임 초기화', h('div', { style: { lineHeight: 1.6 } },
      '모든 진행 상황을 지우고 처음부터 다시 시작합니다.', h('br'),
      '열린 계통, 모은 카드와 다이아몬드, 골드코인, 티켓, 소리·연출 설정이 모두 사라지며 되돌릴 수 없습니다.'),
    [{ label: '취소', value: false }, { label: '초기화', value: true, cls: 'danger' }]);
    if (!ok) return;
    const ok2 = await dialog(app, '정말 초기화할까요?', '이 작업은 되돌릴 수 없습니다.',
      [{ label: '취소', value: false }, { label: '모두 지우고 다시 시작', value: true, cls: 'danger' }]);
    if (ok2) app.resetGame();
  }

  const render = () => {
    cleanup();
    page.innerHTML = '';
    const sv = app.save;
    const row = (k, ...v) => h('div', { class: 'devrow' }, h('span', { class: 'k' }, k), ...v);
    const btn = (label, fn, cls = '') => h('button', { class: `btn small ${cls}`, onclick: async () => { await fn(); app.persist(); render(); } }, label);
    const coinVal = h('span', { class: 'val num' });
    const offTick = app.onTick(() => { coinVal.textContent = app.coinWhole(); if (app.now() % 500 < 100) showPos(); });
    coinVal.textContent = app.coinWhole();
    cleanup = offTick;

    const selId = sv.selected;
    const L = app.L(selId);

    const pal = h('select', {}, [256, 32, 16].map((c) => h('option', { value: c, selected: sv.dev.palette === c }, `${c}색`)));
    pal.addEventListener('change', () => { sv.dev.palette = Number(pal.value); app.persist(); toast(app, `카드 그림: ${pal.value}색`); });
    const disc = h('select', {}, [[null, '기본 (0.001%)'], [0.01, '1%'], [0.1, '10%'], [0.5, '50%']].map(([v, t]) =>
      h('option', { value: v === null ? '' : v, selected: (sv.dev.discovery ?? null) === v }, t)));
    disc.addEventListener('change', () => { sv.dev.discovery = disc.value === '' ? null : Number(disc.value); app.persist(); });
    // 소리: 켜기 + 음량 막대(0~100). 막대를 움직이는 동안 바로 반영하고, 놓을 때 저장한다.
    const au = sv.audio;
    const volRow = (label, onKey, volKey, apply, preview) => {
      const on = h('input', { type: 'checkbox', checked: au[onKey] });
      const pct = h('span', { class: 'val num', style: { minWidth: '64px' } }, `${Math.round(au[volKey] * 100)}%`);
      const bar = h('input', { type: 'range', min: 0, max: 100, step: 1, value: Math.round(au[volKey] * 100), class: 'vol', disabled: !au[onKey] });
      bar.addEventListener('input', () => { au[volKey] = Number(bar.value) / 100; pct.textContent = `${bar.value}%`; setVolumes({ [volKey === 'bgmVol' ? 'bgm' : 'sfx']: au[volKey] }); });
      bar.addEventListener('change', () => { app.persist(); if (preview) preview(); });
      on.addEventListener('change', () => { au[onKey] = on.checked; bar.disabled = !on.checked; apply(on.checked); app.persist(); if (on.checked && preview) preview(); });
      return row(label, h('label', { class: 'toggle' }, on, '켜기'), bar, pct);
    };
    const bgmRow = volRow('배경음악', 'bgm', 'bgmVol', (x) => setBgmEnabled(x));
    const sfxRow = volRow('효과음', 'sfx', 'sfxVol', (x) => setSoundEnabled(x), () => sfxFull());
    // v0.11: 배경 음악 테마 — 고르면 모든 화면의 곡이 바뀐다
    const themeSel = h('select', { class: 'theme-sel' }, THEMES.map((t) => h('option', { value: t.id, selected: (au.theme || DEFAULT_THEME) === t.id }, t.title)));
    themeSel.addEventListener('change', () => { au.theme = themeSel.value; app.persist(); setBgmTheme(au.theme); showPos(); });
    const themeRow = row('배경 음악 테마', themeSel);
    // 개발 도구: 곡 골라 듣기
    const trackSel = h('select', {}, [['', '화면에 따름'], ['title', '1 시작 화면'], ['pull', '2 뽑기 화면'], ['draw', '3 뽑기 연출'], ['book', '4 도감']]
      .map(([v, t]) => h('option', { value: v, selected: (bgmOverride() || '') === v }, t)));
    trackSel.addEventListener('change', () => { setBgmOverride(trackSel.value || null); });
    const trackPos = h('span', { class: 'num', style: { color: '#6A6A66' } });
    const NAMES = { title: '1 시작', pull: '2 뽑기', draw: '3 연출', book: '4 도감' };
    const themeTitle = (id) => (THEMES.find((t) => t.id === id) || {}).title || id;
    const showPos = () => {
      const p = bgmNow();
      trackPos.textContent = !sv.audio.bgm ? '배경음악 꺼짐' : p ? `지금: ${themeTitle(p.theme)} ${NAMES[p.track]} · ${p.bar + 1}/${BARS}마디 · ${p.pass + 1}번째 반복` : '화면을 한 번 누르면 시작합니다';
    };
    showPos();
    const procView = h('select', {}, [['tree', '계통수 안 (v0.3)'], ['panel', '카드 패널 (v0.2)']].map(([v, t]) => h('option', { value: v, selected: (sv.dev.procView || 'tree') === v }, t)));
    procView.addEventListener('change', () => { sv.dev.procView = procView.value; app.persist(); });
    const bigTest = h('input', { type: 'checkbox', checked: !!sv.dev.bigTest });
    bigTest.addEventListener('change', () => {
      sv.dev.bigTest = bigTest.checked;
      if (!bigTest.checked) { sv.opened = sv.opened.filter((x) => x !== 'bigtest'); if (sv.selected === 'bigtest') sv.selected = sv.opened[0]; }
      app.persist();
      location.reload();
    });
    const hideEn = h('input', { type: 'checkbox', checked: sv.dev.hideSmallEn });
    hideEn.addEventListener('change', () => { sv.dev.hideSmallEn = hideEn.checked; app.persist(); });

    const instantPull = async (k) => {
      if (app.phase(selId) === 'choose') { toast(app, '뽑기 화면에서 시작 계통을 먼저 고르세요'); return; }
      const st = app.st(selId);
      const res = resolvePull(L, st, rollDraws(L, k, Math.random, sv.dev.discovery ?? DISCOVERY_RATE));
      sv.stats.pulls += k;
      app.persistLin(selId);
      app.applyRewards(selId, res);
      const a = lineageStats(L, st);
      const expanded = res.rewards.completeKind === 'start';
      app.applyExpand();
      toast(app, `${L.name}${L.sub ? `(시작 계통 ${L.sub.name})` : ''}: ${n(k)}회 → 카드 ${n(a.owned)}/${n(a.total)}, 평균 ${a.avg.toFixed(2)}성, 조각 +${res.rewards.pieces}${res.rewards.gold ? ', 금색 티켓 +1' : ''}${expanded ? ' · 전체로 넓어짐' : ''}`, 3500);
    };

    page.append(
      h('h2', {}, '설정'),
      h('h3', {}, '소리'),
      bgmRow,
      themeRow,
      sfxRow,
      h('h3', {}, '게임'),
      h('div', { class: 'devrow' }, h('span', { class: 'k' }, '게임 초기화'),
        h('button', { class: 'btn small danger', onclick: () => resetGame() }, '처음부터 다시 시작'),
        h('span', { style: { color: '#6A6A66' } }, '모든 계통·카드·재화·설정을 지우고 처음 상태로 되돌립니다')),
      h('div', { class: 'devbox' },
        h('h2', { style: { marginTop: '14px' } }, '개발용 설정과 도구'),
        h('p', { style: { color: '#8A6A2A', marginTop: 0 } }, '개발 버전에서만 보입니다. 1.0부터는 숨깁니다.'),
        h('h3', {}, '재화'),
        row('골드코인', coinVal,
          btn('0개', () => { sv.coin = setCoins(app.now(), 0); }),
          btn('+100', () => { sv.coin = setCoins(app.now(), coinNow(sv.coin, app.now()) + 100 * COIN_UNIT); }),
          btn('+1,000', () => { sv.coin = setCoins(app.now(), coinNow(sv.coin, app.now()) + 1000 * COIN_UNIT); }),
          btn('최대(8,000)', () => { sv.coin = setCoins(app.now(), COIN_MAX); })),
        row('금색 티켓', h('span', { class: 'val num' }, n(sv.tickets.gold)), btn('+1', () => { sv.tickets.gold++; }), btn('0으로', () => { sv.tickets.gold = 0; })),
        row('은색 티켓', h('span', { class: 'val num' }, n(sv.tickets.silver)), btn('+1', () => { sv.tickets.silver++; }), btn('0으로', () => { sv.tickets.silver = 0; })),
        row('계통 뽑기 조각', h('span', { class: 'val num' }, n(sv.tickets.pieces)), btn('+10', () => { sv.tickets.pieces += 10; }), btn('+100', () => { sv.tickets.pieces += 100; }), btn('0으로', () => { sv.tickets.pieces = 0; })),
        row(`다이아몬드 (${L.name})`, h('span', { class: 'val num' }, n(app.st(selId).dia)),
          btn('+1,000', () => { app.st(selId).dia += 1000; app.persistLin(selId); }),
          btn('+10,000', () => { app.st(selId).dia += 10000; app.persistLin(selId); })),
        h('h3', {}, '뽑기'),
        row('발견 확률', disc),
        row('뽑기 후 처리 방식', procView),
        row(`연출 없이 즉시 뽑기 (${L.name}, 코인 쓰지 않음)`,
          btn('100회', () => instantPull(100)), btn('1,000회', () => instantPull(1000)), btn('8,640회 (하루치)', () => instantPull(8640))),
        h('h3', {}, '화면'),
        row('카드 그림 색 수', pal, h('span', { style: { color: '#6A6A66' } }, '계통 단위 한 장의 공용 팔레트 (16·32·256색 비교)')),
        row('작은 카드의 영문명', h('label', { class: 'toggle' }, hideEn, '카드 폭 70px 이하에서 숨기기')),
        h('h3', {}, '배경음악'),
        row('곡 골라 듣기', trackSel, trackPos),
        h('h3', {}, '계통과 저장'),
        row('대형 시험 계통 (약 4,000장)', h('label', { class: 'toggle' }, bigTest, '켜면 계통 목록에 추가 (다시 불러옴)')),
        row('계통', btn('모든 계통 열기', () => { app.order.forEach((id) => { if (!sv.opened.includes(id)) sv.opened.push(id); }); toast(app, '모든 계통을 열었습니다'); }),
          btn(`선택 계통 초기화 (${L.name})`, async () => {
            const ok = await dialog(app, '계통 초기화', `‘${L.name}’ 계통의 카드와 다이아몬드, 시작 계통 선택을 모두 지웁니다.`, [{ label: '취소', value: false }, { label: '지우기', value: true, cls: 'danger' }]);
            if (ok) { delete sv.lin[selId]; delete sv.starts[selId]; app.activate(selId); app.persist(); }
          }, 'danger')),
        h('h3', {}, '정보'),
        row('버전', h('span', { class: 'val' }, `v${app.version}`)),
        row('누적 뽑기', h('span', { class: 'val num' }, `${n(sv.stats.pulls)}회`)),
        ...app.order.map((id) => {
          const X = app.fullL(id), A = app.L(id), ph = app.phase(id);
          const phase = ph === 'start' ? ` · 시작 계통 ${A.sub.name}(${n(A.cards.length)}장)` : ph === 'choose' ? ' · 시작 계통 고르기 전' : '';
          return row(X.name, h('span', { class: 'num' }, `${X.size === 'small' ? '작은' : '큰'} 계통 · 카드 ${n(X.cards.length)}장 (일반 ${n(X.normalCount)} · 연결 ${n(X.connCount)}) · 그룹 ${n(X.groups.length)}개 · 깊이 ${X.maxDepth + 1}단계${sv.opened.includes(id) ? phase : ' · 잠김'}`));
        }),
      ));
  };
  render();
  return { destroy: () => cleanup() };
}

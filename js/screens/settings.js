// 설정 화면: 설정 항목은 아직 비워 두고, 개발 버전에서는 개발용 설정과 도구를 함께 둔다.
import { h, icons, toast, dialog, n } from '../ui/dom.js';
import { setCoins, coinNow } from '../core/coins.js';
import { COIN_MAX, COIN_UNIT, DISCOVERY_RATE } from '../core/rules.js';
import { rollDraws, resolvePull, newLinState, lineageStats } from '../core/game.js';
import { SAVE_KEY } from '../core/save.js';
import { setSoundEnabled, sfxFull } from '../ui/fx.js';

export function settingsScreen(app, root) {
  const page = h('div', { class: 'page' });
  let cleanup = () => {};
  root.append(
    h('div', { class: 'topbar' }, h('button', { class: 'btn small', onclick: () => app.go('start') }, icons.home(22), '홈'),
      h('b', { style: { fontSize: '24px' } }, '설정')),
    page);

  const render = () => {
    cleanup();
    page.innerHTML = '';
    const sv = app.save;
    const row = (k, ...v) => h('div', { class: 'devrow' }, h('span', { class: 'k' }, k), ...v);
    const btn = (label, fn, cls = '') => h('button', { class: `btn small ${cls}`, onclick: async () => { await fn(); app.persist(); render(); } }, label);
    const coinVal = h('span', { class: 'val num' });
    const offTick = app.onTick(() => { coinVal.textContent = app.coinWhole(); });
    coinVal.textContent = app.coinWhole();
    cleanup = offTick;

    const selId = sv.selected;
    const L = app.L(selId);

    const pal = h('select', {}, [256, 32, 16].map((c) => h('option', { value: c, selected: sv.dev.palette === c }, `${c}색`)));
    pal.addEventListener('change', () => { sv.dev.palette = Number(pal.value); app.persist(); toast(app, `카드 그림: ${pal.value}색`); });
    const disc = h('select', {}, [[null, '기본 (0.001%)'], [0.01, '1%'], [0.1, '10%'], [0.5, '50%']].map(([v, t]) =>
      h('option', { value: v === null ? '' : v, selected: (sv.dev.discovery ?? null) === v }, t)));
    disc.addEventListener('change', () => { sv.dev.discovery = disc.value === '' ? null : Number(disc.value); app.persist(); });
    const sound = h('input', { type: 'checkbox', checked: sv.dev.sound });
    sound.addEventListener('change', () => { sv.dev.sound = sound.checked; setSoundEnabled(sound.checked); app.persist(); if (sound.checked) sfxFull(); });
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
      const st = app.st(selId);
      const res = resolvePull(L, st, rollDraws(L, k, Math.random, sv.dev.discovery ?? DISCOVERY_RATE));
      sv.tickets.pieces += res.rewards.pieces;
      sv.tickets.gold += res.rewards.gold;
      sv.tickets.silver += res.rewards.silver;
      sv.stats.pulls += k;
      app.persistLin(selId);
      const a = lineageStats(L, st);
      toast(app, `${L.name}: ${n(k)}회 → 카드 ${n(a.owned)}/${n(a.total)}, 평균 ${a.avg.toFixed(2)}성, 조각 +${res.rewards.pieces}${res.rewards.gold ? ', 금색 티켓 +1' : ''}`, 3500);
    };

    page.append(
      h('h2', {}, '설정'),
      h('p', { style: { color: '#6A6A66' } }, '설정 항목은 아직 없습니다.'),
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
        row('효과음 (시험)', h('label', { class: 'toggle' }, sound, '게이지가 차는 소리와 가득 찼을 때 소리')),
        h('h3', {}, '계통과 저장'),
        row('대형 시험 계통 (약 4,000장)', h('label', { class: 'toggle' }, bigTest, '켜면 계통 목록에 추가 (다시 불러옴)')),
        row('계통', btn('모든 계통 열기', () => { app.order.forEach((id) => { if (!sv.opened.includes(id)) sv.opened.push(id); }); toast(app, '모든 계통을 열었습니다'); }),
          btn(`선택 계통 초기화 (${L.name})`, async () => {
            const ok = await dialog(app, '계통 초기화', `‘${L.name}’ 계통의 카드와 다이아몬드를 모두 지웁니다.`, [{ label: '취소', value: false }, { label: '지우기', value: true, cls: 'danger' }]);
            if (ok) { app.states.set(selId, newLinState(L)); app.persistLin(selId); }
          }, 'danger')),
        row('저장', btn('모든 저장 지우기', async () => {
          const ok = await dialog(app, '모든 저장 지우기', '진행 상황을 모두 지우고 처음부터 시작합니다.', [{ label: '취소', value: false }, { label: '지우기', value: true, cls: 'danger' }]);
          if (ok) { localStorage.removeItem(SAVE_KEY); location.reload(); }
        }, 'danger')),
        h('h3', {}, '정보'),
        row('버전', h('span', { class: 'val' }, `v${app.version}`)),
        row('누적 뽑기', h('span', { class: 'val num' }, `${n(sv.stats.pulls)}회`)),
        ...app.order.map((id) => {
          const X = app.L(id);
          return row(X.name, h('span', { class: 'num' }, `카드 ${n(X.cards.length)}장 (일반 ${n(X.normalCount)} · 연결 ${n(X.connCount)}) · 그룹 ${n(X.groups.length)}개 · 깊이 ${X.maxDepth + 1}단계${sv.opened.includes(id) ? '' : ' · 잠김'}`));
        }),
      ));
  };
  render();
  return { destroy: () => cleanup() };
}

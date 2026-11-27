// CREDIT: 게임에 들어간 모든 출처(이미지, 글, 글꼴 등)
import { h, icons } from '../ui/dom.js';

// 관련 페이지가 있는 내용은 누르면 새 탭으로 연다
const a = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

export function creditScreen(app, root) {
  root.append(
    h('div', { class: 'topbar' }, h('button', { class: 'btn small', onclick: () => app.go('start') }, icons.home(22), '홈'),
      h('b', { style: { fontSize: '24px' } }, 'CREDIT')),
    h('div', { class: 'page' },
      h('h2', {}, '무한뽑기 · Endless Gacha'),
      h('p', {}, `시제품 v${app.version}. 비상업 게임입니다. 소스: `, a('https://github.com/yjkeun0937/endlessgacha', 'github.com/yjkeun0937/endlessgacha')),
      h('h2', {}, '글꼴'),
      h('p', {}, a('https://github.com/orioncactus/pretendard', 'Pretendard'), ' — Copyright (c) 2021, Kil Hyung-jin, with Reserved Font Name Pretendard. ',
        a('https://openfontlicense.org/', 'SIL Open Font License 1.1'), '. 게임에 쓰인 글자만 남긴 서브셋으로 줄여 넣었습니다(변경 사항).'),
      h('h2', {}, '카드 그림'),
      h('p', {}, '시제품의 32×32 카드 그림은 동물 종류별로 도형을 조합해 자동으로 만든 임시 그림입니다(자체 제작). 공개 사진을 쓰게 되면 사진마다 원본 주소, 작성자, 라이선스와 변경 사항(32×32로 줄이고 색을 줄임)을 여기에 적습니다.'),
      h('h2', {}, '카드 글과 데이터'),
      h('ul', {},
        h('li', {}, '개 품종 이름과 FCI 그룹·섹션 구분: ', a('https://www.fci.be/Nomenclature/Default.aspx', 'FCI 품종 목록'), '(Fédération Cynologique Internationale). 게임에 맞게 섹션을 묶거나 나눴습니다.'),
        h('li', {}, '고양이·말·소·돼지·양·염소·닭 등의 품종 목록: 널리 알려진 품종에서 골랐습니다(시제품, 검토 필요).'),
        h('li', {}, '카드의 짧은 글은 위 데이터(원산지, 분류)로 자동 생성했습니다. 위키데이터·위키백과 글은 아직 넣지 않았습니다.')),
      h('h2', {}, '아이콘'),
      h('p', {}, '골드코인, 다이아몬드, 계통 뽑기 조각, 은색·금색 티켓, 별 아이콘은 기획서의 가안을 바탕으로 새로 그렸습니다(자체 제작).'),
    ),
  );
}

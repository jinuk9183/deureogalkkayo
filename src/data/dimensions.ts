import type { DimensionStatus, ProductDimensionEntry, SpacePreset } from '../types/fit.ts';

export const STATUS_LABELS: Record<DimensionStatus | 'unregistered', string> = {
  official: '공식 제원',
  measured: '실측 기준',
  sample_pending: '참고치(실측 권장)',
  unregistered: '치수 미등록',
};

export interface QuickCategoryItem {
  query: string;
  label: string;
  categoryKey: string;
  defaultUprightOnly: boolean;
  defaultMode: 'car' | 'home';
}

export const QUICK_CATEGORIES: QuickCategoryItem[] = [
  { query: '유모차', label: '유모차', categoryKey: 'products-baby-strollers', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '카시트', label: '카시트', categoryKey: 'products-baby-strollers', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '캠핑용품', label: '캠핑용품', categoryKey: 'products-sports-camping', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '여행 캐리어', label: '여행 캐리어', categoryKey: 'products-fashion-luggage', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '로봇청소기', label: '로봇청소기', categoryKey: 'products-home-vacuums', defaultUprightOnly: true, defaultMode: 'home' },
  { query: '냉장고', label: '냉장고', categoryKey: 'products-home-appliances-major', defaultUprightOnly: true, defaultMode: 'home' },
  { query: '세탁기·건조기', label: '세탁기·건조기', categoryKey: 'products-home-appliances-major', defaultUprightOnly: true, defaultMode: 'home' },
  { query: 'TV', label: 'TV', categoryKey: 'products-electronics-tvs', defaultUprightOnly: true, defaultMode: 'home' },
];

/**
 * 자동차 트렁크는 제조사가 리터(VDA) 용량 위주로 발표하고
 * 입구 유효폭/높이(cm)를 공식 표기하지 않는 경우가 많으므로
 * 투명하게 status: "sample_pending"으로 표기하고 사용자가 바로 수정·저장할 수 있게 한다.
 */
export const SPACE_PRESETS: SpacePreset[] = [
  {
    id: 'avante-cn7',
    mode: 'car',
    group: '준중형 세단',
    name: '아반떼 (CN7)',
    subtitle: '참고치 · 트렁크 입구 협소 주의',
    interior: { width: 103, depth: 102, height: 50 },
    opening: { width: 92, height: 42 },
    openingLabel: '트렁크 입구',
    source: '국내 준중형 세단 트렁크 평균 참고치 (연식·옵션별 실측 후 수정 권장)',
    status: 'sample_pending',
  },
  {
    id: 'grandeur-gn7',
    mode: 'car',
    group: '준대형 세단',
    name: '그랜저 (GN7)',
    subtitle: '참고치 · 긴 바닥, 낮은 높이',
    interior: { width: 108, depth: 112, height: 52 },
    opening: { width: 98, height: 45 },
    openingLabel: '트렁크 입구',
    source: '국내 준대형 세단 트렁크 평균 참고치 (트림별 실측 후 수정 권장)',
    status: 'sample_pending',
  },
  {
    id: 'tucson-nx4',
    mode: 'car',
    group: '준중형 SUV',
    name: '투싼 (NX4)',
    subtitle: '참고치 · 2열 시트 세움 기준',
    interior: { width: 105, depth: 92, height: 76 },
    opening: { width: 100, height: 71 },
    openingLabel: '테일게이트 입구',
    source: '준중형 SUV 2열 직립 시 평균 참고치 (바닥 보드 위치에 따라 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'sorento-mq4',
    mode: 'car',
    group: '중형 SUV',
    name: '쏘렌토 (MQ4)',
    subtitle: '참고치 · 5인승/3열 폴딩 기준',
    interior: { width: 110, depth: 106, height: 79 },
    opening: { width: 104, height: 74 },
    openingLabel: '테일게이트 입구',
    source: '중형 SUV 3열 폴딩 시 평균 참고치 (5·6·7인승별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'ioniq5-ne',
    mode: 'car',
    group: '전기 SUV',
    name: '아이오닉 5',
    subtitle: '참고치 · 슬라이딩 2열 중간 기준',
    interior: { width: 107, depth: 95, height: 67 },
    opening: { width: 102, height: 62 },
    openingLabel: '테일게이트 입구',
    source: '전기 SUV 해치형 평균 참고치 (2열 슬라이드 위치별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'carnival-ka4',
    mode: 'car',
    group: '미니밴',
    name: '카니발 (KA4)',
    subtitle: '참고치 · 4열 싱킹/탈거 기준',
    interior: { width: 126, depth: 118, height: 102 },
    opening: { width: 120, height: 95 },
    openingLabel: '테일게이트 입구',
    source: '국내 대형 MPV 4열 수납 시 평균 참고치 (시트 배열별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'tesla-modely',
    mode: 'car',
    group: '전기 SUV',
    name: '테슬라 모델 Y',
    subtitle: '참고치 · 패스트백 테일게이트 기준',
    interior: { width: 109, depth: 106, height: 69 },
    opening: { width: 104, height: 64 },
    openingLabel: '해치 입구',
    source: '중형 전기 SUV 패스트백 해치 평균 참고치 (러기지 하부 제외·실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'hyundai-santafe-mx5',
    mode: 'car',
    group: '중형 SUV',
    name: '현대 싼타페 (MX5)',
    subtitle: '참고치 · 박스형 넓은 개구부',
    interior: { width: 112, depth: 108, height: 83 },
    opening: { width: 108, height: 79 },
    openingLabel: '테일게이트 입구',
    source: '박스형 중형 SUV 2열 직립 기준 참고치 (5·6·7인승별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'kia-ev3',
    mode: 'car',
    group: '소형 전기 SUV',
    name: '기아 EV3',
    subtitle: '참고치 · 2열 시트 세움 기준',
    interior: { width: 101, depth: 82, height: 68 },
    opening: { width: 97, height: 64 },
    openingLabel: '테일게이트 입구',
    source: '소형 전기 SUV 트렁크 평균 참고치 (러기지 보드 단수별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'kia-ray',
    mode: 'car',
    group: '경형 박스카',
    name: '기아 레이',
    subtitle: '참고치 · 높은 천장, 짧은 바닥',
    interior: { width: 100, depth: 46, height: 106 },
    opening: { width: 96, height: 100 },
    openingLabel: '테일게이트 입구',
    source: '경형 박스카 2열 가장 뒤로 민 기준 참고치 (슬라이드 위치별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'hyundai-casper',
    mode: 'car',
    group: '경형 SUV',
    name: '현대 캐스퍼',
    subtitle: '참고치 · 2열 슬라이딩 기본 기준',
    interior: { width: 98, depth: 50, height: 74 },
    opening: { width: 93, height: 69 },
    openingLabel: '테일게이트 입구',
    source: '경형 SUV 2열 직립 기준 참고치 (시트 전후 위치별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'apt-door-82',
    mode: 'home',
    group: '아파트 현관',
    name: '표준 아파트 현관 + 15인승 엘리베이터',
    subtitle: '참고치 · 대형 가전 반입 기본선',
    interior: { width: 130, depth: 160, height: 210 },
    opening: { width: 88, height: 205 },
    openingLabel: '현관문(유효)',
    secondaryOpening: { width: 90, height: 210 },
    secondaryOpeningLabel: '엘리베이터 문',
    source: '공동주택 일반 현관·엘리베이터 참고치 (실제 문틀 안쪽 유효폭 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'officetel-door',
    mode: 'home',
    group: '오피스텔·원룸',
    name: '오피스텔 현관 + 소형 엘리베이터',
    subtitle: '참고치 · 냉장고·TV 박스 주의',
    interior: { width: 110, depth: 135, height: 205 },
    opening: { width: 80, height: 200 },
    openingLabel: '현관문(유효)',
    secondaryOpening: { width: 80, height: 200 },
    secondaryOpeningLabel: '엘리베이터 문',
    source: '중소형 오피스텔 출입구 참고치 (도어클로저·손잡이 돌출부 제외 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'villa-door-only',
    mode: 'home',
    group: '빌라·단독주택',
    name: '다세대·빌라 좁은 방화문 (계단 반입)',
    subtitle: '참고치 · 문틀 유효폭 78cm 가정',
    interior: { width: 115, depth: 120, height: 200 },
    opening: { width: 78, height: 196 },
    openingLabel: '현관 방화문',
    source: '구축 다세대 주택 방화문 일반 참고치 (회전 반경은 별도 확인 필요)',
    status: 'sample_pending',
  },
];

/**
 * 제품 치수 데이터셋:
 * - GenRank 자동 매칭은 브랜드명이 아닌 정확한 모델명이 일치할 때만 수행한다.
 * - 일반 참고 규격(matchable: false)은 참고 계산기 모드에서만 쓰며 실제 브랜드에 절대 붙이지 않는다.
 */
export const PRODUCT_DIMENSIONS: ProductDimensionEntry[] = [
  {
    id: 'stroller-yoyo2',
    categoryHint: '유모차',
    brand: '스토케',
    brandTokens: ['stokke', '스토케', 'babyzen', '베이비젠'],
    modelPatterns: ['yoyo2', 'yoyo', '요요2', '요요'],
    excludePatterns: ['yoyo3', '요요3', 'xplory', '익스플로리', 'trailz', '트레일즈', 'beat', '비트'],
    matchable: true,
    modelName: '요요2 (폴딩)',
    dimensions: { width: 44, depth: 18, height: 52 },
    defaultUprightOnly: false,
    measureNote: '접었을 때 본체 기준',
    source: 'Stokke 공식 YOYO² 규격 안내 (52×44×18 cm)',
    sourceUrl: 'https://www.stokke.com',
    status: 'official',
  },
  {
    id: 'stroller-dragonfly',
    categoryHint: '유모차',
    brand: '부가부',
    brandTokens: ['bugaboo', '부가부'],
    modelPatterns: ['dragonfly', '드래곤플라이'],
    matchable: true,
    modelName: '드래곤플라이 (시트 포함 폴딩)',
    dimensions: { width: 52, depth: 36, height: 90 },
    defaultUprightOnly: false,
    measureNote: '시트 장착 일체형 폴딩 기준',
    source: 'Bugaboo 공식 드래곤플라이 폴딩 규격 (36×52×90 cm)',
    sourceUrl: 'https://www.bugaboo.com',
    status: 'official',
  },
  {
    id: 'stroller-fox5',
    categoryHint: '유모차',
    brand: '부가부',
    brandTokens: ['bugaboo', '부가부'],
    modelPatterns: ['fox 5', 'fox5', '폭스5', '폭스 5'],
    excludePatterns: ['fox 3', 'fox3', 'fox 2', 'fox2', '폭스3', '폭스2', 'renew', '리뉴'],
    matchable: true,
    modelName: '폭스5 (시트 포함 일체형 폴딩)',
    dimensions: { width: 60, depth: 44, height: 90 },
    defaultUprightOnly: false,
    measureNote: '원피스 셀프스탠딩 폴딩 기준',
    source: 'Bugaboo 공식 Fox 5 폴딩 규격 (90×60×44 cm)',
    sourceUrl: 'https://www.bugaboo.com',
    status: 'official',
  },
  {
    id: 'stroller-butterfly',
    categoryHint: '유모차',
    brand: '부가부',
    brandTokens: ['bugaboo', '부가부'],
    modelPatterns: ['butterfly', '버터플라이'],
    matchable: true,
    modelName: '버터플라이 (폴딩)',
    dimensions: { width: 45, depth: 23, height: 54 },
    defaultUprightOnly: false,
    measureNote: '초소형 기내반입형 폴딩 기준',
    source: 'Bugaboo 공식 Butterfly 폴딩 규격 (45×23×54 cm)',
    sourceUrl: 'https://www.bugaboo.com',
    status: 'official',
  },
  {
    id: 'stroller-priam',
    categoryHint: '유모차',
    brand: '싸이벡스',
    brandTokens: ['cybex', '싸이벡스', '사이벡스'],
    modelPatterns: ['priam', '프리암'],
    excludePatterns: ['e-priam', 'epriam', '이프리암', 'solution', '솔루션', 'sirona', '시로나'],
    matchable: true,
    modelName: '프리암 (프레임+시트 폴딩)',
    dimensions: { width: 51.5, depth: 31.5, height: 85 },
    defaultUprightOnly: false,
    measureNote: '시트 포함 최소 폴딩 기준',
    source: 'CYBEX 공식 Priam 규격 (85×51.5×31.5 cm)',
    sourceUrl: 'https://www.cybex-online.com',
    status: 'official',
  },
  {
    id: 'stroller-joolz-aer-plus',
    categoryHint: '유모차',
    brand: '줄즈',
    brandTokens: ['joolz', '줄즈'],
    modelPatterns: ['aer+', 'aer +', 'aer plus', 'aerplus', '에어+', '에어플러스', '에어 플러스'],
    excludePatterns: ['day', '데이', 'hub', '허브', 'geo', '지오'],
    matchable: true,
    modelName: '에어+ (폴딩)',
    dimensions: { width: 45, depth: 21.5, height: 53.5 },
    defaultUprightOnly: false,
    measureNote: '기내반입형 폴딩 기준',
    source: 'Joolz 공식 Aer+ 규격 (45×53.5×21.5 cm)',
    sourceUrl: 'https://www.joolz.com',
    status: 'official',
  },
  {
    id: 'robovac-roborock-s8-maxv',
    categoryHint: '로봇청소기',
    brand: '로보락',
    brandTokens: ['roborock', '로보락'],
    modelPatterns: ['s8 maxv ultra', 's8 maxv', 's8맥스v'],
    matchable: true,
    modelName: 'S8 MaxV Ultra (도크 포함)',
    dimensions: { width: 40.9, depth: 41.9, height: 47.0 },
    defaultUprightOnly: true,
    measureNote: '올인원 스테이션 외경 기준',
    source: '다나와 등록 제품 제원 기준 (40.9×41.9×47.0 cm)',
    sourceUrl: 'https://www.danawa.com',
    status: 'official',
  },
  {
    id: 'fridge-lg-objet-870',
    categoryHint: '냉장고',
    brand: 'LG전자',
    brandTokens: ['lg', 'lg전자', '엘지'],
    modelPatterns: ['t876', 't876mee312', '노크온 870', '오브제 870'],
    matchable: true,
    modelName: '디오스 오브제 4도어 870L (본체)',
    dimensions: { width: 91.4, depth: 91.8, height: 178.7 },
    defaultUprightOnly: true,
    measureNote: '본체 외경 기준 (포장 박스 제외)',
    source: 'LG 디오스 오브제 노크온 870L 대표 모델(T876) 제원 (914×918×1787 mm)',
    status: 'official',
  },
  {
    id: 'fridge-lg-fitmax',
    categoryHint: '냉장고',
    brand: 'LG전자',
    brandTokens: ['lg', 'lg전자', '엘지'],
    modelPatterns: ['m626', 'fit & max', 'fitmax'],
    matchable: true,
    modelName: '오브제 Fit & Max 600L대 (본체)',
    dimensions: { width: 91.4, depth: 69.8, height: 186.0 },
    defaultUprightOnly: true,
    measureNote: '슬림 빌트인 타입 본체 기준',
    source: 'LG 오브제 600L대(M626 시리즈) 다나와 제원 (914×698×1860 mm)',
    sourceUrl: 'https://www.danawa.com',
    status: 'official',
  },
  // 아래 항목들은 참고 규격 계산기 전용(matchable: false) — 실제 브랜드에 자동 매칭하지 않음
  {
    id: 'tv-65-box-ref',
    categoryHint: 'TV',
    brand: '참고 규격',
    matchable: false,
    modelName: '65인치 TV (배송 박스 참고)',
    dimensions: { width: 161, depth: 17, height: 96 },
    defaultUprightOnly: true,
    measureNote: '완충재 포함 배송 박스 참고치',
    source: '65인치 TV 일반적인 배송 박스 참고치 (모델별 박스 치수 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'tv-55-box-ref',
    categoryHint: 'TV',
    brand: '참고 규격',
    matchable: false,
    modelName: '55인치 TV (배송 박스 참고)',
    dimensions: { width: 136, depth: 16, height: 83 },
    defaultUprightOnly: true,
    measureNote: '완충재 포함 배송 박스 참고치',
    source: '55인치 TV 일반적인 배송 박스 참고치 (모델별 박스 치수 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'luggage-28',
    categoryHint: '캐리어',
    brand: '참고 규격',
    matchable: false,
    modelName: '28인치 대형 캐리어 (참고)',
    dimensions: { width: 52, depth: 31, height: 76 },
    defaultUprightOnly: false,
    measureNote: '바퀴·손잡이 포함 일반 외경 참고치',
    source: '시중 28인치 화물용 캐리어 평균 참고치 (브랜드별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'luggage-24',
    categoryHint: '캐리어',
    brand: '참고 규격',
    matchable: false,
    modelName: '24인치 중형 캐리어 (참고)',
    dimensions: { width: 45, depth: 27, height: 66 },
    defaultUprightOnly: false,
    measureNote: '바퀴·손잡이 포함 일반 외경 참고치',
    source: '시중 24인치 화물용 캐리어 평균 참고치 (브랜드별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'camping-cooler-45l',
    categoryHint: '캠핑',
    brand: '참고 규격',
    matchable: false,
    modelName: '하드 쿨러 45L급 (참고)',
    dimensions: { width: 65, depth: 40, height: 39 },
    defaultUprightOnly: true,
    measureNote: '보냉 유지 목적 정방향 참고치',
    source: '시중 45L급 로토몰드 쿨러 평균 참고치 (모델별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'camping-chair-bag',
    categoryHint: '캠핑',
    brand: '참고 규격',
    matchable: false,
    modelName: '롤테이블 수납 가방 (참고)',
    dimensions: { width: 92, depth: 24, height: 18 },
    defaultUprightOnly: false,
    measureNote: '120×60급 폴딩 테이블 가방 기준',
    source: '캠핑 롤테이블 일반 수납 가방 참고치 (모델별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'carseat-isofix',
    categoryHint: '카시트',
    brand: '참고 규격',
    matchable: false,
    modelName: '회전형 카시트 박스 (참고)',
    dimensions: { width: 46, depth: 56, height: 66 },
    defaultUprightOnly: false,
    measureNote: '출고 패키지 기준 참고치',
    source: 'ISOFIX 회전형 카시트 일반 출고 박스 참고치 (모델별 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'washer-tower',
    categoryHint: '세탁기',
    brand: '참고 규격',
    matchable: false,
    modelName: '드럼 세탁건조기 원바디 (참고)',
    dimensions: { width: 70, depth: 77, height: 189 },
    defaultUprightOnly: true,
    measureNote: '세워서 반입 필수 가전 참고치',
    source: '국내 원바디 세탁건조기 대표 체급 참고치 (설치 전 공식 도면 확인 필수)',
    status: 'sample_pending',
  },
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsToken(text: string, token: string): boolean {
  const cleanText = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const cleanToken = token.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!cleanText || !cleanToken) return false;

  // ASCII/영숫자 기반 모델명은 단어 경계로 비교해 오매칭 방지 (예: aer vs aerodynamic, s8 vs s80)
  if (/^[a-z0-9+ .&-]+$/.test(cleanToken)) {
    const escaped = escapeRegExp(cleanToken).replace(/\s+/g, '\\s+');
    const pattern = new RegExp(`(^|[^a-z0-9])${escaped}(?=$|[^a-z0-9])`, 'i');
    return pattern.test(cleanText);
  }

  // 한글 모델명 비교: 공백을 무시해 "폭스 5"와 "폭스5"를 동일하게 인식하되 모델명 전체가 포함되어야 함
  const compactText = cleanText.replace(/\s+/g, '');
  const compactToken = cleanToken.replace(/\s+/g, '');
  return compactText.includes(compactToken);
}

/**
 * 엄격한 정확 모델명 매칭:
 * - 브랜드 이름만 일치하는 경우에는 절대 다른 모델 치수를 붙이지 않고 null을 반환한다.
 * - 브랜드 토큰(있을 경우) + 정확한 모델명 패턴이 모두 일치하고, 제외 패턴에 걸리지 않아야 매칭된다.
 */
export function matchProductDimension(
  brandOrName: string,
  _categoryHint?: string,
): ProductDimensionEntry | null {
  const normalizedName = brandOrName.trim().toLowerCase();
  if (!normalizedName) return null;

  for (const entry of PRODUCT_DIMENSIONS) {
    if (entry.matchable === false) continue;
    if (!entry.modelPatterns || entry.modelPatterns.length === 0) continue;

    // 1) 제외 패턴 확인 (예: Solution T, Donkey, Xplory, Day 5 등 오매칭 차단)
    if (entry.excludePatterns?.some((ex) => containsToken(normalizedName, ex))) {
      continue;
    }

    // 2) 정확한 모델명 토큰 필수 일치
    const modelMatched = entry.modelPatterns.some((pat) => containsToken(normalizedName, pat));
    if (!modelMatched) continue;

    // 3) 브랜드 토큰이 정의된 경우 브랜드도 함께 일치 확인
    if (entry.brandTokens && entry.brandTokens.length > 0) {
      const brandMatched = entry.brandTokens.some((bt) => containsToken(normalizedName, bt));
      if (!brandMatched) continue;
    }

    return entry;
  }

  return null;
}

export function getPresetProductsForCalculator(categoryQuery?: string): ProductDimensionEntry[] {
  const q = (categoryQuery || '').trim().toLowerCase();
  if (!q) return PRODUCT_DIMENSIONS;
  const matched = PRODUCT_DIMENSIONS.filter(
    (item) =>
      item.categoryHint.toLowerCase().includes(q) ||
      q.includes(item.categoryHint.toLowerCase()) ||
      item.modelName.toLowerCase().includes(q) ||
      item.brand.toLowerCase().includes(q),
  );
  return matched.length > 0 ? matched : PRODUCT_DIMENSIONS;
}

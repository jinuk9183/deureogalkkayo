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
  defaultUprightOnly: boolean;
  defaultMode: 'car' | 'home';
}

export const QUICK_CATEGORIES: QuickCategoryItem[] = [
  { query: '유모차', label: '유모차', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '카시트', label: '카시트', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '캠핑', label: '캠핑용품', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '캐리어', label: '여행 캐리어', defaultUprightOnly: false, defaultMode: 'car' },
  { query: '로봇청소기', label: '로봇청소기', defaultUprightOnly: true, defaultMode: 'home' },
  { query: '냉장고', label: '냉장고', defaultUprightOnly: true, defaultMode: 'home' },
  { query: '세탁기', label: '세탁기·건조기', defaultUprightOnly: true, defaultMode: 'home' },
  { query: 'TV', label: 'TV', defaultUprightOnly: true, defaultMode: 'home' },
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
 * - 확인된 제조사 공식 제원만 status: "official" + source 기재
 * - 박스/패키지 추산치나 일반 규격 참고치는 반드시 status: "sample_pending"으로 정직하게 표기
 */
export const PRODUCT_DIMENSIONS: ProductDimensionEntry[] = [
  {
    id: 'stroller-yoyo2',
    categoryHint: '유모차',
    brand: '스토케',
    aliases: ['stokke', 'yoyo', '요요', '요요2', '요요3', '베이비젠'],
    modelName: '요요2 (폴딩)',
    dimensions: { width: 44, depth: 18, height: 52 },
    defaultUprightOnly: false,
    measureNote: '접었을 때 본체 기준',
    source: 'Stokke 공식 YOYO² 규격 안내 (52×44×18cm)',
    sourceUrl: 'https://www.stokke.com',
    status: 'official',
  },
  {
    id: 'stroller-dragonfly',
    categoryHint: '유모차',
    brand: '부가부',
    aliases: ['bugaboo', 'dragonfly', '드래곤플라이', '부가부'],
    modelName: '드래곤플라이 (시트 포함 폴딩)',
    dimensions: { width: 52, depth: 36, height: 90 },
    defaultUprightOnly: false,
    measureNote: '시트 장착 일체형 폴딩 기준',
    source: 'Bugaboo 공식 드래곤플라이 폴딩 규격 (36×52×90cm)',
    sourceUrl: 'https://www.bugaboo.com',
    status: 'official',
  },
  {
    id: 'stroller-priam',
    categoryHint: '유모차',
    brand: '싸이벡스',
    aliases: ['cybex', 'priam', '프리암', '싸이벡스', '미오스'],
    modelName: '프리암 (프레임+시트 폴딩)',
    dimensions: { width: 51.5, depth: 31.5, height: 85 },
    defaultUprightOnly: false,
    measureNote: '시트 포함 최소 폴딩 기준',
    source: 'CYBEX 공식 Priam 규격 (85×51.5×31.5cm)',
    sourceUrl: 'https://www.cybex-online.com',
    status: 'official',
  },
  {
    id: 'stroller-joolz-aer',
    categoryHint: '유모차',
    brand: '줄즈',
    aliases: ['joolz', 'aer', '에어플러스', '줄즈'],
    modelName: '에어+ 참고 규격 (폴딩)',
    dimensions: { width: 45, depth: 21.5, height: 53.5 },
    defaultUprightOnly: false,
    measureNote: '기내반입형 폴딩 참고치',
    source: '휴대용 유모차 기내반입급 참고치 (구매 전 해당 연식 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'robovac-roborock-s8',
    categoryHint: '로봇청소기',
    brand: '로보락',
    aliases: ['roborock', 's8', 'maxv', '로보락'],
    modelName: 'S8 MaxV Ultra (도크 포함)',
    dimensions: { width: 40.9, depth: 41.9, height: 47.0 },
    defaultUprightOnly: true,
    measureNote: '올인원 스테이션 외경 기준',
    source: '다나와 등록 제품 제원 기준 (40.9×41.9×47.0cm)',
    sourceUrl: 'https://www.danawa.com',
    status: 'official',
  },
  {
    id: 'fridge-lg-objet-870',
    categoryHint: '냉장고',
    brand: 'LG전자',
    aliases: ['lg', '디오스', '오브제', '노크온', '엘지', 'lg전자'],
    modelName: '디오스 오브제 4도어 870L (본체)',
    dimensions: { width: 91.4, depth: 91.8, height: 178.7 },
    defaultUprightOnly: true,
    measureNote: '본체 외경 기준 (포장 박스 제외)',
    source: 'LG 디오스 오브제 노크온 870L 대표 모델(T876) 제원 (914×918×1787mm)',
    status: 'official',
  },
  {
    id: 'fridge-lg-fitmax',
    categoryHint: '냉장고',
    brand: 'LG전자',
    aliases: ['fit & max', 'fitmax', '600l', '빌트인 냉장고'],
    modelName: '오브제 Fit & Max 600L대 (본체)',
    dimensions: { width: 91.4, depth: 69.8, height: 186.0 },
    defaultUprightOnly: true,
    measureNote: '슬림 빌트인 타입 본체 기준',
    source: 'LG 오브제 600L대(M626 시리즈) 다나와 제원 (914×698×1860mm)',
    sourceUrl: 'https://www.danawa.com',
    status: 'official',
  },
  {
    id: 'tv-samsung-65-box',
    categoryHint: 'TV',
    brand: '삼성전자',
    aliases: ['samsung', '삼성', '삼성전자', 'neo qled', 'oled tv'],
    modelName: '65인치 TV (배송 박스 참고)',
    dimensions: { width: 161, depth: 17, height: 96 },
    defaultUprightOnly: true,
    measureNote: '완충재 포함 배송 박스 참고치',
    source: '65인치 TV 일반적인 배송 박스 참고치 (모델별 박스 치수 실측 권장)',
    status: 'sample_pending',
  },
  {
    id: 'tv-lg-55-box',
    categoryHint: 'TV',
    brand: 'LG전자',
    aliases: ['lg tv', '올레드', 'lg전자 tv'],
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
    aliases: ['28인치', '대형 캐리어', '수하물'],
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
    aliases: ['24인치', '중형 캐리어'],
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
    aliases: ['아이스박스', '쿨러', '캠핑 쿨러'],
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
    aliases: ['캠핑 테이블', '릴렉스 체어', '캠핑'],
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
    aliases: ['카시트', '회전형 카시트', 'isofix'],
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
    aliases: ['워시타워', '세탁기', '건조기', '세탁건조기'],
    modelName: '드럼 세탁건조기 원바디 (참고)',
    dimensions: { width: 70, depth: 77, height: 189 },
    defaultUprightOnly: true,
    measureNote: '세워서 반입 필수 가전 참고치',
    source: '국내 원바디 세탁건조기 대표 체급 참고치 (설치 전 공식 도면 확인 필수)',
    status: 'sample_pending',
  },
];

export function matchProductDimension(
  brandOrName: string,
  categoryHint: string,
): ProductDimensionEntry | null {
  const normalizedName = brandOrName.trim().toLowerCase();
  if (!normalizedName) return null;

  const hintLower = categoryHint.trim().toLowerCase();

  // 1) Try matching within same category first
  const sameCategory = PRODUCT_DIMENSIONS.filter(
    (entry) =>
      hintLower.includes(entry.categoryHint.toLowerCase()) ||
      entry.categoryHint.toLowerCase().includes(hintLower),
  );

  const searchPool = sameCategory.length > 0 ? sameCategory : PRODUCT_DIMENSIONS;

  for (const entry of searchPool) {
    const brandMatch = normalizedName.includes(entry.brand.toLowerCase()) || entry.brand.toLowerCase().includes(normalizedName);
    const aliasMatch = entry.aliases.some(
      (alias) => normalizedName.includes(alias.toLowerCase()) || alias.toLowerCase().includes(normalizedName),
    );
    if (brandMatch || aliasMatch) {
      return entry;
    }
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

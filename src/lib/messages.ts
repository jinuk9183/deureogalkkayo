/**
 * 사용자에게 노출되는 빈 결과·지연·API 오류·폴백 안내 문구를 한곳에서 관리한다.
 * README.md 문서 목록과 항상 동기화한다.
 */
export const UI_MESSAGES = {
  APP_TAGLINE: '유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요.',
  EMPTY_RESULTS: '조건에 맞는 제품이 없습니다. 다른 차종이나 검색어로 확인해 보세요.',
  SLOW_LOADING: 'GenRank 응답을 불러오는 데 4초 이상 걸리고 있습니다. 잠시만 기다려 주세요.',
  API_ERROR_TITLE: '실시간 GenRank 순위 조회에 실패했습니다.',
  API_ERROR_HINT: '네트워크 또는 서버 상태를 확인한 뒤 다시 시도해 주세요. 공식 제원 및 직접 치수 판정은 계속 이용할 수 있습니다.',
  SNAPSHOT_FALLBACK: '지난 주차 자료로 표시하고 있습니다. 실시간 연결이 복구되면 최신 측정 주를 자동으로 확인합니다.',
  AWAITING_SNAPSHOT: '실시간 GenRank 원문 분석은 API 키가 연결된 환경에서 자동으로 표시됩니다. 지금은 제조사 공식 제원과 차종 참고치로 즉시 판정할 수 있습니다.',
  RETRY_LABEL: '다시 시도',
  NO_INSIGHT_DATA: '아직 분석된 GenRank AI 답변 원문(response_text)이 없습니다. API 키 연결 환경에서 최신 주차 원문을 분석해 표시합니다.',
  DIRECT_MEASURE_PROMPT: '치수를 직접 입력하면 즉시 입체 투시(3D)와 단면 도면으로 판정합니다.',
  SOURCE_DISTINCTION: 'GenRank API 자료(AI 추천 순위·원문 답변)와 제조사 공식 치수(data/official-specs.json) 및 차종 참고치를 구분 표기합니다.',
} as const;

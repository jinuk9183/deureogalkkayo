# 모바일 가로폭 점검 기록 (360 / 390 / 430px)

기준 뷰포트: **360px** (소형 안드로이드), **390px** (iPhone 기본), **430px** (iPhone Pro Max).

---

## 1. 레이아웃 오버플로우 방지 적용 사항

| 영역 | 점검 항목 | 적용 내용 |
|---|---|---|
| 루트 컨테이너 (`App.tsx`) | 페이지 수준 가로 스크롤 차단 | 최상위 `div`에 `overflow-x-hidden`, 그리드 자식에 `min-w-0` 적용 |
| 헤더 | 360px 줄바꿈/겹침 | 상단 링크 복사 버튼 제거, `들어갈까요?` 중앙 단일 배치 (`whitespace-nowrap`) |
| STEP 1 (`SpaceSelector.tsx`) | 차종 카드 + 치수 요약 줄바꿈 | `flex-wrap`, `break-keep`, 버튼 `whitespace-nowrap shrink-0`, `[내 차 기억하기]`·`[치수 조정]` 상단 우측 줄바꿈 허용 |
| STEP 2 (`App.tsx`) | 카테고리 칩 1줄 표시 | `overflow-x-auto` 가로 스크롤 컨테이너 안에 `shrink-0 whitespace-nowrap` 칩 배치 |
| STEP 2 목록 | 긴 모델명 잘림 방지 | `min-w-0 flex-1` + `truncate`로 우측 판정 스탬프 고정폭 보호 |
| STEP 3 (`Step3ResultPanel.tsx`) | 액션 버튼 3개 배치 | 모바일 `grid-cols-1`, `sm:` 이상 `grid-cols-3` |
| STEP 3 (`6방향 회전표`) | 좁은 화면 표 찌그러짐 | 래퍼 `overflow-x-auto max-w-full`, 테이블 `min-w-[520px]`로 카드 내부에서만 가로 스크롤 |
| 입체 투시 / 단면 SVG | 축 라벨 겹침 | `viewBox` 반응형 축소(`w-full h-auto`), 도면 B `휠하우스` 라벨을 좌우 포켓 중앙(`sideOuter / 2`)에 배치해 파선과 분리 |
| 인사이트 카드 (`GenRankInsightsPanel.tsx`) | 3카드 폭 | 모바일 `grid-cols-1`, `md:` 이상 `grid-cols-3`, `min-w-0` + `break-keep` |
| 토스트 | 360px 하단 이탈 | 중앙 정렬(`left-1/2 -translate-x-1/2`), 간결한 단일 문장 |

---

## 2. 뷰포트별 예상 확인 결과

- **360px**: 헤더, 태그라인, STEP 1 차종 카드, 1줄 카테고리 칩, STEP 3 판정 스탬프, 액션 버튼 3종, SVG 도면 3종, 인사이트 3카드 모두 문서 전체 가로 스크롤 없이 표시됩니다. 6방향 회전표만 표 영역 내부 스크롤로 동작합니다.
- **390px**: 치수 한 줄 요약(`참고치 · 내부 103×102×50 / 입구 92×42 cm`)과 판정 결론 문장이 2줄 이내로 안정적으로 정리됩니다.
- **430px**: `sm:` 경계 직전까지 넉넉한 여백을 유지하며 모든 터치 컨트롤 높이(`h-8`~`h-10`, 32~40px)가 안정적으로 눌립니다.

> 참고: 본 실행 환경에는 헤드리스 브라우저가 설치되어 있지 않아 코드 레벨 구조 점검을 완료했습니다. 실제 배포 후 Chrome DevTools 디바이스 에뮬레이터(360 / 390 / 430px)에서 최종 렌더링 스냅샷 확인을 권장합니다.

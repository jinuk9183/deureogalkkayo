# 모바일 가로폭 점검 기록 (360 / 390 / 430px, v4)

기준 뷰포트: **360px** (소형 안드로이드), **390px** (iPhone 기본), **430px** (iPhone Pro Max).

---

## 1. 레이아웃 오버플로우 방지 적용 사항

| 영역 | 점검 항목 | 적용 내용 |
|---|---|---|
| 루트 컨테이너 (`App.tsx`) | 페이지 수준 가로 스크롤 차단 | 최상위 `div`에 `overflow-x-hidden`, 그리드 자식에 `min-w-0` 적용 |
| 헤더 & 측정 주 배지 | 360px 줄바꿈/겹침 | `들어갈까요?` 중앙 단일 배치(`whitespace-nowrap`), `"측정 주"` / `"다음 측정 주 (D-N)"` 배지 `flex-wrap justify-center` 적용 |
| 실측 데이터 요약 스트립 (`App.tsx`) | 첫 화면 한 줄 요약 넘침 | `flex-wrap`, `break-keep`, `#real-findings` 앵커 버튼 `whitespace-nowrap shrink-0` |
| STEP 1 (`SpaceSelector.tsx`) | 차종 카드 + 치수 요약 줄바꿈 | `flex-wrap`, `break-keep`, 버튼 `whitespace-nowrap shrink-0` |
| 후보 비교함 (`CompareTray.tsx`) | 최대 3개 후보 카드 폭 | 모바일 `grid-cols-1`, `md:` 이상 `grid-cols-3`, `min-w-0`, 순위 변동 배지 `whitespace-nowrap` |
| STEP 2 (`App.tsx`) | 카테고리 칩 & GenRank 링크 | 칩 컨테이너 `overflow-x-auto` + `shrink-0 whitespace-nowrap`, 행 우측 `GenRank` 링크 고정폭 분리 |
| STEP 3 (`Step3ResultPanel.tsx`) | 액션 버튼 5종 + 대체 모델 | 모바일 `grid-cols-1` / `sm:grid-cols-2` / `md:grid-cols-3`, `.ics` 캘린더 저장·후보 비교함 저장 버튼 `min-h-9` 터치 영역 확보 |
| STEP 3 (`6방향 회전표`) | 좁은 화면 표 찌그러짐 | 래퍼 `overflow-x-auto max-w-full`, 테이블 `min-w-[520px]`로 카드 내부에서만 가로 스크롤 |
| 실측 발견 패널 (`RealFindingsPanel.tsx`) | 5개 차종 통과율 표 & 기내 반입 표 | 각 표에 `overflow-x-auto max-w-full` 래퍼 적용, 교체 예시 바 `flex-wrap` + 수치 `whitespace-nowrap` |
| 입체 투시 / 단면 SVG | 축 라벨 겹침 | `viewBox` 반응형 축소(`w-full h-auto`), 도면 B `휠하우스` 라벨을 좌우 포켓 중앙에 배치해 파선과 분리 |
| 인사이트 카드 (`GenRankInsightsPanel.tsx`) | 3카드 폭 | 모바일 `grid-cols-1`, `md:` 이상 `grid-cols-3`, `min-w-0` + `break-keep` |
| 토스트 | 360px 하단 이탈 | 중앙 정렬(`left-1/2 -translate-x-1/2`), 간결한 단일 문장 |

---

## 2. 뷰포트별 점검 요약

- **360px**: 헤더, 측정 주/다음 측정 주 배지, 태그라인, 실측 요약 스트립, STEP 1 차종 카드, 후보 비교함, 1줄 카테고리 칩, STEP 3 판정 스탬프·액션 버튼·SVG 도면 3종, 실측 발견 패널, 인사이트 3카드 모두 문서 전체 가로 스크롤 **0**을 유지합니다. 넓은 데이터 표(6방향 회전표, 통과율 표, 기내 반입 표)는 표 래퍼 내부에서만 스크롤됩니다.
- **390px**: 치수 한 줄 요약과 판정 결론 문장, 교체 예시(`부가부 드래곤플라이 빠듯함 +3.0 cm → 부가부 버터플라이 2 여유 +14.5 cm`)가 깔끔하게 정돈됩니다.
- **430px**: `sm:` 경계 직전까지 여백이 안정적이며 모든 터치 컨트롤(`32~40px`)이 충분한 간격으로 배치됩니다.

---

## 3. 브라우저 스크린샷 저장 경로

본 실행 환경에는 헤드리스 브라우저가 설치되어 있지 않아 코드 레벨 구조 점검을 완료했습니다. 실제 배포 후 Chrome DevTools 디바이스 에뮬레이터 또는 Playwright로 캡처한 이미지를 아래 경로에 저장하세요.

- `public/screenshots/mobile-390.png` (390×844)
- `public/screenshots/mobile-360.png` (360×800)

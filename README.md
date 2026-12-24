# 들어갈까요?

**유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요.**

국산·수입 22개 차종(기본: 아반떼 CN7) 트렁크 제원과 [GenRank.com](https://www.genrank.com/ko-kr/c/products-baby-strollers) 한국어 AI 추천 순위·출처 인용·주간 추이·동반 추천 데이터 및 제조사 공식 폴딩 치수를 결합해, 6방향 회전 + 트렁크 입구 통과 여부를 계산하고 **입체 투시(Isometric 3D) SVG**와 **CAD 스타일 후면·평면도**로 즉시 판정하는 웹 서비스입니다.

- 배포 주소: https://deureogalkkayo.vercel.app
- 출처 데이터: [GenRank.com](https://www.genrank.com/ko-kr/c/products-baby-strollers) (API v2, `language=ko`)

## 실행 방법 (Quick Start)

> `GENRANK_API_KEY`는 절대 클라이언트 코드·커밋·번들에 포함하지 않습니다.

```bash
# 1) 의존성 설치
npm install

# 2) 개발 서버 실행 (포트 3000)
npm run dev

# 3) 프로덕션 빌드 + SSG 프리렌더 (홈 + 22개 차종 + 38개 품목 + sitemap.xml)
npm run build

# 4) 최신 주차 GenRank v2 스냅샷 갱신 (같은 week_start면 재호출 생략)
GENRANK_API_KEY=your_key npm run fetch:snapshot

# 5) 타입 체크
npm run lint
```

## 검증된 개별 URL (HTTP 200 확인)

| 구분 | 경로 | 설명 |
|---|---|---|
| 홈 | [`/`](https://deureogalkkayo.vercel.app/) | 즉시 판정기 + 5개 차종 통과율 + 기내 반입 검증 + GenRank v2 분석 |
| 차종별 | [`/car/avante-cn7`](https://deureogalkkayo.vercel.app/car/avante-cn7) | 현대 아반떼 CN7 기준 38개 품목 적재 판정표 (고유 SEO HTML) |
| 차종별 | [`/car/kia-ray`](https://deureogalkkayo.vercel.app/car/kia-ray) | 기아 레이 기준 38개 품목 적재 판정표 (고유 SEO HTML) |
| 차종별 | [`/car/tesla-modely`](https://deureogalkkayo.vercel.app/car/tesla-modely) | 테슬라 모델 Y 기준 38개 품목 적재 판정표 (`/car/tesla-model-y` → 301) |
| 품목별 | [`/item/stroller-yoyo3`](https://deureogalkkayo.vercel.app/item/stroller-yoyo3) | 스토케 요요3 기준 22개 차종 비교표 (고유 SEO HTML) |
| 품목별 | [`/item/stroller-dragonfly`](https://deureogalkkayo.vercel.app/item/stroller-dragonfly) | 부가부 드래곤플라이 기준 22개 차종 비교표 (고유 SEO HTML) |
| 사이트맵 | [`/sitemap.xml`](https://deureogalkkayo.vercel.app/sitemap.xml) | 홈 1 + 차종 22 + 품목 38 = 총 61개 검증 URL |

**핵심 데이터 발견:** `data/official-specs.json` 공식 제원 32종을 `fitEngine`으로 교차 계산하면 경차 박스카 **기아 레이(25/32, 78.1%)**가 준중형 세단 **아반떼 CN7(23/32, 71.9%)**보다 더 많이 들어가며, 휴대·절충형 유모차 **8/8종(전체 공식 유모차 13/13종)**이 일반 항공사 대표 기내 반입 기준(`55×40×20 cm`, 3축 정렬)을 초과합니다. 또한 아반떼 CN7에서 `부가부 드래곤플라이(빠듯함 +3.0 cm)`를 `부가부 버터플라이 2(여유 +14.5 cm)`로 바꾸면 여유 공간이 크게 확보되며, GenRank v2 스냅샷이 연결되면 AI 답변 내 수치 누락률·모델별 편차·동반 추천(`/graph`) 통과 대안·출처 인용 해부(`/citations`)·주간 순위 변동(`/history`)이 추가 런타임 API 호출(HTTP 429) 없이 첫 HTML과 UI 양쪽에 즉시 표시됩니다.

## 스크린샷 (`public/screenshots/`)

| 데스크톱 메인 | 판정·입체·CAD 도면 |
|---|---|
| ![데스크톱 메인 화면](public/screenshots/pickle-1798073522512.png) | ![판정 및 3D·CAD 도면](public/screenshots/pickle-1798073524447.png) |

| 실측·GenRank v2 분석 | 빈 결과 안내 화면 |
|---|---|
| ![실측 및 GenRank v2 분석 화면](public/screenshots/pickle-1798073526447.png) | ![빈 결과 안내 화면](public/screenshots/pickle-1798073528163.png) |

---

## 주요 기능

1. **차 트렁크 전용 즉시 판정 (`STEP 1 → 2 → 3`)**
   - 자동차 트렁크(22종)와 유모차·카시트·캠핑용품·골프백·캐리어(38종: 공식 32 · 참고 6)에 집중했습니다.
   - 기본 화면에서 아반떼 CN7 × 부가부 드래곤플라이 판정 스탬프(여유 / 빠듯함 / 불가)와 3D·단면 도면이 즉시 보입니다.
2. **실측 데이터 발견 (`RealFindingsPanel` + 첫 HTML SSG 주입)**
   - **대표 5개 차종 공식 제원 32종 통과율 비교**: 기아 레이(78.1%), 현대 아반떼 CN7(71.9%), 기아 쏘렌토 MQ4(96.9%), 테슬라 모델 Y(96.9%), 기아 카니발 KA4(96.9%).
   - **기내 반입 기준(`55×40×20 cm`) 초과 검증**: 공식 유모차 접이 크기를 3축 정렬해 초과 모델 수, 모델명, 초과 cm, 제조사 출처 URL(`sourceUrl`) 표시.
   - **대체 모델 교체 사례**: `부가부 드래곤플라이 빠듯함 +3.0 cm → 부가부 버터플라이 2 여유 +14.5 cm` (`fitEngine` 동적 계산).
3. **판정 이후 6가지 액션 & 재방문 루프**
   - **`[통과하는 대체 모델로 바꾸기]`** (AI 동반 추천 `/graph` 통과 대안 우선 제안)
   - **`[도면 PNG 저장]`** (`1200×630` PNG 다운로드)
   - **`[결과 공유 링크 복사]`** (`/car/{id}?item={specId}`)
   - **`[실측 체크리스트 복사]`**
   - **`[다음 측정 주 알림(.ics) 저장]`** (매주 일요일 KST 기준 RFC 5545 캘린더 파일)
   - **`[내 후보 비교함 저장]`** (`localStorage` 최대 3개 보관 및 순위 변동 표시)

---

## 사용하는 GenRank.com API v2 경로

스냅샷 우선(Snapshot-first) 아키텍처로 평소 방문자는 `data/genrank-snapshot.json`을 즉시 읽어 **런타임 HTTP 429가 발생하지 않습니다**. 아래 경로는 주간 자동 갱신 워크플로우(`.github/workflows/update-genrank-snapshot.yml`, 매주 일요일 03:00 UTC / KST 12:00 + 수동 `workflow_dispatch`) 및 스냅샷이 비어 있거나 오래된 경우에만 `/api/*` 서버리스 프록시를 통해 최소 호출(일일 100회 한도 내 약 15회/주)됩니다.

| 엔드포인트 | 프록시 경로 | 활용 내용 |
|---|---|---|
| `GET /runs?language=ko` | `/api/runs` | 최신 완료(`completed`) 측정 주 `week_start` 감지 |
| `GET /categories/{key}/rankings?language=ko&limit=50` | `/api/rankings` | 유모차·캠핑용품 추천 순위 결합 |
| `GET /categories/{key}/citations?language=ko&limit=20&urls=3` | `/api/citations` | **(A) 출처 인용 해부**: `types[].by_model[].responses` 합계 및 `domains[].responses` Top 5·URL |
| `GET /categories/{key}/history?language=ko&weeks=12&top=50` | `/api/history` | **(B) 주간 순위 변동**: 12주 `weeks` · `entities[].points[]` 급상승/급락 및 통과 모델 상승 하이라이트 |
| `GET /categories/{key}/graph?language=ko&nodes=50&min_answers=2&domains=10` | `/api/graph` | **(C) AI 동반 추천 통과 대안**: `edges[].answers` 기반 공출현 통과 모델 추천 |
| `GET /categories/{key}/matrix?language=ko&limit=50` | `/api/matrix` | AI 모델별 언급 편차 분석 |
| `GET /categories/{key}/questions?language=ko&limit=50` | `/api/questions` | 카테고리 대표 질문 및 `slug` 목록 수집 |
| `GET /questions/results?slugs=...&language=ko` | `/api/question-results` | 실제 `response_text` 키워드·수치 누락·공식 치수 대조 사례 분석 |

---

## 데이터 출처 분리

| 출처 구분 | 데이터 위치 | 포함 정보 | 갱신 방식 |
|---|---|---|---|
| **GenRank API v2** | `/api/*` 서버리스 프록시 · `data/genrank-snapshot.json` | 한국어 AI 추천 순위, 출처 인용, 주간 추이, 동반 추천, 원문 답변 | 주간 GitHub Actions 또는 `GENRANK_API_KEY` 기반 `npm run fetch:snapshot` |
| **제조사 공식·참고 제원** | `data/official-specs.json` | 38개 품목(공식 32 · 참고 6) 접이 치수, 품목 분류, 공식 출처 URL(`sourceUrl`) | 저장소 정적 원본 (앱·SSG 단일 공유) |
| **차종 트렁크 참고치** | `data/cars.json` | 국산·수입 22개 차종 내부 가로·깊이·높이 및 입구 가로·높이 참고치 | 저장소 정적 원본 (앱·SSG 단일 공유) |

---

## 안내 문구 중앙 관리 (`src/lib/messages.ts`)

| 상태 | 키 | 문구 |
|---|---|---|
| 태그라인 | `APP_TAGLINE` | 유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요. |
| 빈 결과 | `EMPTY_RESULTS` | 조건에 맞는 제품이 없습니다. 다른 차종이나 검색어로 확인해 보세요. |
| 느림 (4초+) | `SLOW_LOADING` | GenRank 응답을 불러오는 데 4초 이상 걸리고 있습니다. 잠시만 기다려 주세요. |
| API 실패 | `API_ERROR_TITLE` | 실시간 GenRank 순위 조회에 실패했습니다. |
| 재시도 버튼 | `RETRY_LABEL` | 다시 시도 |
| 스냅샷 폴백 | `SNAPSHOT_FALLBACK` | 지난 주차 자료로 표시하고 있습니다. 실시간 연결이 복구되면 최신 측정 주를 자동으로 확인합니다. |
| 대기 안내 | `AWAITING_SNAPSHOT` | 일요일 자동 갱신 대기 · GitHub Actions 수동 실행 시 5개 API 실데이터 표시 |

---

## 모바일 가로폭 점검 (`360px / 390px / 430px`)

- 상세 점검 항목: [`docs/mobile-check.md`](docs/mobile-check.md)
- 코드 레벨 구조 점검 기준 **360px / 390px / 430px 모두 페이지 전체 가로 스크롤 0**을 목표로 `overflow-x-hidden`, `min-w-0`, 반응형 `viewBox`, 표 내부 전용 `overflow-x-auto`를 적용했습니다.

---

## 디렉터리 구조

```text
.github/workflows/
  update-genrank-snapshot.yml  매주 일요일 03:00 UTC 자동 갱신 (+ workflow_dispatch 수동 실행)
api/                        Vercel 서버리스 프록시 (GENRANK_API_KEY 서버 전용)
  _genrank.ts               공통 allowlist fetch / limit·slug 검증
  runs.ts / rankings.ts / citations.ts / history.ts / graph.ts
  questions.ts / matrix.ts / question-results.ts / categories.ts / entity.ts
data/
  cars.json                 22개 차종 트렁크 참고치 (앱·SSG 단일 원본)
  official-specs.json       38개 품목(공식 32 + 참고 6) 치수 및 제조사 URL
  genrank-snapshot.json     최신 주차 GenRank v2 스냅샷 v3 (주간 자동 갱신)
scripts/
  fetch-genrank-snapshot.mjs  실제 GenRank v2 원문·인용·추이·그래프 수집 후 snapshot 저장
  prerender.mjs               빌드 시 홈 + /car/{id} 22개 + /item/{id} 38개 + sitemap.xml 생성
src/
  lib/fitEngine.ts          6방향 회전 + 입구 통과 판정 + 한국어 조사(이/가) 처리
  lib/realFindings.ts       대표 5개 차종 통과율·기내 반입 검증·교체 예시·.ics 생성
  lib/genrankAnalyzer.ts    response_text / matrix 결정론적 분석기 (categoryKey 엄격 매칭)
  lib/genrankInsightsV2.ts  citations / history / graph 파싱 및 통과 대안 매칭기
  lib/messages.ts           빈 결과·지연·오류·폴백 안내 문구 중앙 관리
  components/               IsometricFitSvg, FitBlueprintSvg, SpaceSelector, Step3ResultPanel, RealFindingsPanel, GenRankInsightsPanel, CompareTray 등
public/
  og-image.png              공유 카드 대표 이미지 (1200×630)
  screenshots/              모바일·데스크톱 스크린샷 저장 폴더
docs/
  design-system.md          도면지 디자인 시스템 문서
  mobile-check.md           360 / 390 / 430px 모바일 점검 기록
```

---

## 보안 원칙

- `GENRANK_API_KEY`는 서버리스 함수(`api/*`)와 로컬 수집 스크립트(`scripts/fetch-genrank-snapshot.mjs`)의 `process.env`에서만 읽습니다.
- 모든 외부 요청은 `www.genrank.com` allowlist 호스트, `redirect: 'error'`, `referrerPolicy: 'no-referrer'`, 파라미터 클램핑(`limit<=50`, `slugs<=50`)을 통과합니다.
- SSG 프리렌더(`scripts/prerender.mjs`)의 모든 동적 텍스트는 `escapeHtml()`로 이스케이프합니다.

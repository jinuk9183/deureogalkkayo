# 들어갈까요?

**유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요.**

국산·수입 22개 차종(기본: 아반떼 CN7) 트렁크 제원과 [GenRank.com](https://www.genrank.com/ko-kr) 한국어 AI 추천 순위 및 제조사 공식 폴딩 치수를 결합해, 6방향 회전 + 트렁크 입구 통과 여부를 계산하고 **입체 투시(Isometric 3D) SVG**와 **CAD 스타일 후면·평면도**로 바로 판정하는 웹 서비스입니다.

- 배포 주소: https://deureogalkkayo.vercel.app
- 출처 데이터: [GenRank.com](https://www.genrank.com/ko-kr) (API v2, `language=ko`)

---

## 주요 기능 (v4)

1. **차 트렁크 전용 즉시 판정 (`STEP 1 → 2 → 3`)**
   - 자동차 트렁크(22종)와 유모차·카시트·캠핑용품·골프백·캐리어(38종: 공식 32 · 참고 6)에 집중했습니다.
   - 기본 화면에서 아반떼 CN7 × 부가부 드래곤플라이 판정 스탬프(여유 / 빠듯함 / 불가)와 3D·단면 도면이 즉시 보입니다.
2. **실측 데이터 발견 (`RealFindingsPanel` + 첫 HTML SSG 주입)**
   - **대표 5개 차종 공식 제원 32종 통과율 비교**: 기아 레이, 현대 아반떼 CN7, 기아 쏘렌토 MQ4, 테슬라 모델 Y, 기아 카니발 KA4를 실제 `fitEngine`으로 실시간 계산해 통과 수/전체 수·%를 표시합니다.
   - **기내 반입 기준(`55×40×20 cm`) 초과 검증**: `data/official-specs.json`의 공식 유모차 접이 크기를 3축 정렬해 기준 초과 모델 수, 모델명, 초과 cm, 제조사 출처 URL(`sourceUrl`)을 함께 표시합니다.
   - **구체적 대체 모델 교체 사례**: `부가부 드래곤플라이 빠듯함 +3.0 cm → 부가부 버터플라이 2 여유 +14.5 cm` (아반떼 CN7 기준, `fitEngine` 동적 계산).
3. **GenRank API v2 원문 기반 분석 (`GenRank 원문에서 찾은 사실`)**
   - `GET /categories/{key}/rankings`, `questions`, `matrix`, `GET /questions/results`, `GET /runs` 서버리스 프록시(`/api/*`)로 실제 `response_text`와 4주 `matrix`를 조회합니다.
   - ① 트렁크·접이·컴팩트 키워드 포함률 및 cm/mm/kg 수치 누락 비율
   - ② 같은 카테고리(`categoryKey`) 질문 응답 안에서만 엄격 매칭한 공식 치수 대조 사례 및 원문 발췌
   - ③ 최근 4주 matrix 기준 AI 모델별 언급 편차
   - **주의**: 임의의 추정 수치나 가짜 인용문은 절대 생성하지 않으며, API 키가 없는 환경에서는 대기 안내를 솔직하게 표시합니다.
4. **판정 이후 6가지 액션 & 재방문 루프**
   - **`[통과하는 대체 모델로 바꾸기]`**: 불가·빠듯함 판정 시 같은 카테고리 최상위 통과 모델로 원클릭 전환합니다.
   - **`[도면 PNG 저장]`**: 현재 판정 도면 SVG를 Canvas로 렌더링해 `1200×630` PNG 이미지로 저장합니다.
   - **`[결과 공유 링크 복사]`**: 현재 차종과 제품이 고정된 URL(`/car/{id}?item={specId}`)을 복사합니다.
   - **`[실측 체크리스트 복사]`**: 매장 방문·중고 거래 전 바로 확인할 실측 체크리스트 텍스트를 복사합니다.
   - **`[다음 측정 주 알림(.ics) 저장]`**: 매주 일요일 KST 기준 다음 측정 주(`다음 측정 주 YYYY-MM-DD (D-N)`) 일정을 RFC 5545 `text/calendar` `.ics` 파일로 내려받습니다.
   - **`[내 후보 비교함 저장]`**: `localStorage`에 관심 후보를 최대 3개까지 보관하며, 재방문 시 현재 판정·여유 치수와 GenRank 순위 변동(`▲`/`▼`/`변동없음`)을 나란히 보여줍니다.

---

## 주요 URL 예시

| 구분 | 경로 | 설명 |
|---|---|---|
| 홈 | `/` | 즉시 판정기 + 대표 5개 차종 통과율 + 기내 반입 검증 + GenRank 원문 사실 |
| 차종별 페이지 | `/car/avante-cn7` | 아반떼 CN7 기준 38개 품목 적재 판정표 (고유 SEO HTML) |
| 차종별 페이지 | `/car/tesla-modely` | 테슬라 모델 Y 기준 38개 품목 적재 판정표 (`/car/tesla-model-y` → 301 리디렉트) |
| 차종별 페이지 | `/car/kia-ray` | 기아 레이 기준 38개 품목 적재 판정표 (고유 SEO HTML) |
| 품목별 페이지 | `/item/stroller-yoyo3` | 스토케 요요3 기준 22개 차종 비교표 (고유 SEO HTML) |
| 품목별 페이지 | `/item/stroller-dragonfly` | 부가부 드래곤플라이 기준 22개 차종 비교표 (고유 SEO HTML) |
| 사이트맵 | `/sitemap.xml` | 홈 1 + 차종 22 + 품목 38 = 총 61개 검증 URL |

---

## 데이터 출처 분리

| 출처 구분 | 데이터 위치 | 포함 정보 | 갱신 방식 |
|---|---|---|---|
| **GenRank API v2** | `/api/*` 서버리스 프록시 · `data/genrank-snapshot.json` | 한국어 AI 추천 순위, 측정 주(`week_start`), 질문 원문(`response_text`), 4주 모델별 매트릭스 | 실시간 조회 또는 `GENRANK_API_KEY` 기반 `npm run fetch:snapshot` |
| **제조사 공식·참고 제원** | `data/official-specs.json` | 38개 품목(공식 32 · 참고 6) 접이 치수, 품목 분류, 공식 출처 URL(`sourceUrl`) | 저장소 정적 원본 (앱·SSG 단일 공유) |
| **차종 트렁크 참고치** | `data/cars.json` | 국산·수입 22개 차종 내부 가로·깊이·높이 및 입구 가로·높이 참고치 | 저장소 정적 원본 (앱·SSG 단일 공유) |

> 브랜드명만 같고 모델명이 확인되지 않는 제품은 절대 다른 모델 치수를 붙이지 않고 `치수 미등록 (직접 입력 가능)`으로 처리합니다.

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

## 사용하는 GenRank.com API v2 경로

스냅샷 우선(Snapshot-first) 아키텍처로 평소 방문자는 `data/genrank-snapshot.json`을 즉시 읽어 **런타임 HTTP 429가 발생하지 않습니다**. 아래 경로는 주간 자동 갱신 워크플로우(`.github/workflows/update-genrank-snapshot.yml`, 매주 일요일 03:00 UTC / KST 12:00 + 수동 `workflow_dispatch`) 및 스냅샷이 비어 있거나 오래된 경우에만 `/api/*` 서버리스 프록시를 통해 최소 호출(일일 100회 한도 내 약 15회/주)됩니다.

| 엔드포인트 | 프록시 경로 | 활용 내용 |
|---|---|---|
| `GET /runs?language=ko` | `/api/runs` | 최신 완료(`completed`) 측정 주 `week_start` 감지 |
| `GET /categories/{key}/rankings?language=ko&limit=50` | `/api/rankings` | 유모차·캠핑용품 추천 순위 결합 |
| `GET /categories/{key}/citations?language=ko&limit=20&urls=3` | `/api/citations` | **(A) 출처 인용 해부**: 유형 비율(`types`), Top 5 도메인(`domains`), 출처 URL(`urls`) |
| `GET /categories/{key}/history?language=ko&weeks=12&top=50` | `/api/history` | **(B) 주간 순위 변동**: 12주 `weeks` · `entities[].points[]` 급상승/급락 및 통과 모델 상승 하이라이트 |
| `GET /categories/{key}/graph?language=ko&nodes=50&min_answers=2&domains=10` | `/api/graph` | **(C) AI 동반 추천 통과 대안**: `edges[].answers` 기반 공출현 통과 모델 추천 |
| `GET /categories/{key}/matrix?language=ko&limit=50` | `/api/matrix` | AI 모델별 언급 편차 분석 |
| `GET /categories/{key}/questions?language=ko&limit=50` | `/api/questions` | 카테고리 대표 질문 및 `slug` 목록 수집 |
| `GET /questions/results?slugs=...&language=ko` | `/api/question-results` | 실제 `response_text` 키워드·수치 누락·공식 치수 대조 사례 분석 |

- 자동 갱신 워크플로우: `.github/workflows/update-genrank-snapshot.yml` (`secrets.GENRANK_API_KEY` 사용, 같은 `week_start`일 때 재호출 생략)

---

## 모바일 가로폭 점검 (`360px / 390px / 430px`)

- 상세 점검 항목: [`docs/mobile-check.md`](docs/mobile-check.md)
- 코드 레벨 구조 점검 기준 **360px / 390px / 430px 모두 페이지 전체 가로 스크롤 0**을 목표로 `overflow-x-hidden`, `min-w-0`, 반응형 `viewBox`, 표 내부 전용 `overflow-x-auto`를 적용했습니다.
- 실기기/헤드리스 브라우저 캡처 저장 위치:
  - `public/screenshots/mobile-390.png` (390×844 기준 화면)
  - `public/screenshots/mobile-360.png` (360×800 소형 화면)

---

## 디렉터리 구조

```text
.github/workflows/
  update-genrank-snapshot.yml  매주 일요일 03:00 UTC 자동 갱신 (+ workflow_dispatch 수동 실행)
api/                        Vercel 서버리스 프록시 (GENRANK_API_KEY 서버 전용)
  _genrank.ts               공통 allowlist fetch / limit·slug 검증
  runs.ts                   GET /runs?language=ko
  rankings.ts               GET /categories/{key}/rankings?language=ko&limit=50
  citations.ts              GET /categories/{key}/citations?language=ko&limit=20&urls=3
  history.ts                GET /categories/{key}/history?language=ko&weeks=12&top=50
  graph.ts                  GET /categories/{key}/graph?language=ko&nodes=50&min_answers=2&domains=10
  questions.ts              GET /categories/{key}/questions?language=ko&limit=50
  matrix.ts                 GET /categories/{key}/matrix?language=ko&limit=50
  question-results.ts       GET /questions/results?slugs=...&language=ko (최대 50)
  categories.ts / entity.ts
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
  screenshots/              모바일 검증 스크린샷 저장 폴더 안내
docs/
  design-system.md          도면지 디자인 시스템 문서
  mobile-check.md           360 / 390 / 430px 모바일 점검 기록
```

---

## 환경 변수 및 실행 방법

> `GENRANK_API_KEY`는 절대 클라이언트 코드·커밋·번들에 포함하지 않습니다.

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (포트 3000)
npm run dev

# 실제 GenRank v2 최신 주차 스냅샷 갱신 (week_start 변경 시 자동 갱신)
GENRANK_API_KEY=your_key npm run fetch:snapshot

# 프로덕션 빌드 + SSG 프리렌더 (홈 + 22개 차종 + 38개 품목 + sitemap.xml)
npm run build

# 타입 체크
npm run lint
```

Vercel 배포 시 프로젝트 환경 변수에 `GENRANK_API_KEY`를 등록하면 `/api/*` 서버리스 프록시가 자동으로 실시간 원문 분석을 수행합니다.

---

## 보안 원칙

- `GENRANK_API_KEY`는 서버리스 함수(`api/*`)와 로컬 수집 스크립트(`scripts/fetch-genrank-snapshot.mjs`)의 `process.env`에서만 읽습니다.
- 모든 외부 요청은 `api.genrank.com` allowlist 호스트, `redirect: 'error'`, `referrerPolicy: 'no-referrer'`, 파라미터 클램핑(`limit<=50`, `slugs<=50`)을 통과합니다.
- SSG 프리렌더(`scripts/prerender.mjs`)의 모든 동적 텍스트는 `escapeHtml()`로 이스케이프합니다.

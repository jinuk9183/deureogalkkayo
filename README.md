# 들어갈까요?

**유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요.**

국산·수입 22개 차종(기본: 아반떼 CN7) 트렁크 제원과 [GenRank.com](https://www.genrank.com/ko-kr) 한국어 AI 추천 순위 및 제조사 공식 폴딩 치수를 결합해, 6방향 회전 + 트렁크 입구 통과 여부를 계산하고 **입체 투시(Isometric 3D) SVG**와 **CAD 스타일 후면·평면도**로 바로 판정하는 웹 서비스입니다.

- 배포 주소: https://deureogalkkayo.vercel.app
- 출처 데이터: [GenRank.com](https://www.genrank.com/ko-kr) (API v2, `language=ko`)

---

## 주요 기능

1. **차 트렁크 전용 즉시 판정 (`STEP 1 → 2 → 3`)**
   - 현관문·가전 등 중복 모드를 제거하고 자동차 트렁크(22종)와 유모차·카시트·캠핑용품·골프백·캐리어에 집중했습니다.
   - 기본 화면에서 아반떼 CN7 × 부가부 드래곤플라이 판정 스탬프(여유 / 빠듯함 / 불가)와 3D·단면 도면이 즉시 보입니다.
2. **GenRank API v2 원문 기반 분석 (`GenRank 원문에서 찾은 사실`)**
   - `GET /categories/{key}/rankings`, `questions`, `matrix`, `GET /questions/results`, `GET /runs` 서버리스 프록시(`/api/*`)로 실제 `response_text`와 4주 `matrix`를 조회합니다.
   - ① 트렁크·접이·컴팩트 키워드 포함률 및 cm/mm/kg 수치 누락 비율
   - ② `"차에 쏙/컴팩트"` 언급 모델과 아반떼 CN7 입구 공식 치수의 실제 충돌 사례 및 원문 1줄 발췌
   - ③ 최근 4주 matrix 기준 AI 모델별 언급 편차
   - **주의**: 임의의 추정 수치나 가짜 인용문은 절대 생성하지 않으며, API 키가 없는 환경에서는 대기 안내를 솔직하게 표시합니다.
3. **판정 이후 액션 & 재방문 루프**
   - 불가·빠듯함 시 같은 카테고리 최상위 통과 모델 **`[통과하는 대체 모델로 바꾸기]`** 원클릭 전환
   - **`[도면 PNG 저장]`** (SVG → Canvas → 1200×630 PNG 다운로드)
   - **`[결과 공유 링크 복사]`** (`/car/{id}?item={specId}`)
   - **`[실측 체크리스트 복사]`**
   - **`[내 차 기억하기]`** (`localStorage`) — 재방문 시 최신 `week_start`와 비교해 `"지난 측정 주 대비 AI 순위 변동 N건"` 표시
4. **엄격한 출처 분리 & 모델명 일치 매칭**
   - GenRank API 자료: 실시간/스냅샷 프록시 응답 (`출처: GenRank.com`, `측정 주 YYYY-MM-DD`)
   - 제조사 공식 치수 및 참고치: `data/official-specs.json` (URL 포함)
   - 브랜드명만 같고 모델명이 확인되지 않는 제품은 절대 다른 모델 치수를 붙이지 않고 `치수 미등록 (직접 입력 가능)`으로 처리합니다.

---

## 디렉터리 구조

```text
api/                        Vercel 서버리스 프록시 (GENRANK_API_KEY 서버 전용)
  _genrank.ts               공통 allowlist fetch / limit·slug 검증
  runs.ts                   GET /runs?language=ko
  rankings.ts               GET /categories/{key}/rankings?language=ko&limit=50
  questions.ts              GET /categories/{key}/questions?language=ko&limit=50
  matrix.ts                 GET /categories/{key}/matrix?language=ko&limit=50
  question-results.ts       GET /questions/results?slugs=...&language=ko (최대 50)
  categories.ts / entity.ts
data/
  cars.json                 22개 차종 트렁크 참고치 (앱·SSG 단일 원본)
  official-specs.json       38개 품목(공식 32 + 참고 6) 치수 및 제조사 URL
  genrank-snapshot.json     최신 주차 GenRank 원문 스냅샷 (fetch:snapshot 갱신)
scripts/
  fetch-genrank-snapshot.mjs  실제 GenRank v2 원문 수집·분석 후 snapshot 저장
  prerender.mjs               빌드 시 홈 + /car/{id} 22개 + /item/{id} 38개 + sitemap.xml 생성
src/
  lib/fitEngine.ts          6방향 회전 + 입구 통과 판정 + 한국어 조사(이/가) 처리
  lib/genrankAnalyzer.ts    response_text / matrix 결정론적 분석기
  lib/messages.ts           빈 결과·지연·오류·폴백 안내 문구 중앙 관리
  components/               IsometricFitSvg, FitBlueprintSvg, SpaceSelector, Step3ResultPanel 등
docs/
  design-system.md          도면지 디자인 시스템 문서
  mobile-check.md           360 / 390 / 430px 모바일 점검 기록
```

---

## 안내 문구 중앙 관리 (`src/lib/messages.ts`)

| 키 | 문구 |
|---|---|
| `APP_TAGLINE` | 유모차·카시트·캠핑용품 결제 전날 밤, 내 차 트렁크에 실제로 들어가는지 확인하세요. |
| `EMPTY_RESULTS` | 조건에 맞는 제품이 없습니다. 다른 차종이나 검색어로 확인해 보세요. |
| `SLOW_LOADING` | GenRank 응답을 불러오는 데 4초 이상 걸리고 있습니다. 잠시만 기다려 주세요. |
| `API_ERROR_TITLE` | 실시간 GenRank 순위 조회에 실패했습니다. |
| `SNAPSHOT_FALLBACK` | 지난 주차 자료로 표시하고 있습니다. 실시간 연결이 복구되면 최신 측정 주를 자동으로 확인합니다. |
| `AWAITING_SNAPSHOT` | 실시간 GenRank 원문 분석은 API 키가 연결된 환경에서 자동으로 표시됩니다. 지금은 제조사 공식 제원과 차종 참고치로 즉시 판정할 수 있습니다. |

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

# 프로덕션 빌드 + SSG 프리렌더 (홈 + 22개 차종 + 18개 품목 + sitemap.xml)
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

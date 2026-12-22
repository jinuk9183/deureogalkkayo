# 들어갈까요?

AI가 추천한 1위 유모차·캠핑용품·가전, 내 차 트렁크와 우리 집 현관에 실제로 들어가는지 `cm`로 판정하고 다시 줄 세워 주는 웹앱입니다.

- 데이터 출처: [GenRank.com](https://www.genrank.com) 한국어 지수 (`language=ko`, API v2)
- 기술 스택: React, TypeScript, Tailwind CSS, Express / Vercel Serverless Functions (`/api/*`)

## 주요 기능

1. **공간 선택 및 실측 저장 (`localStorage`)**
   - `[차 트렁크]` / `[현관문·엘리베이터]` 전환
   - 대표 프리셋 선택 및 모든 치수(`cm`) 직접 수정·자동 저장
2. **GenRank 한국어 순위 연동 및 적합도 재정렬**
   - 카테고리 검색·빠른 버튼으로 실제 AI 추천 순위(`week_start` 표기) 조회
   - AI 추천 1위가 안 들어가면 다음 순위 중 실제로 들어가는 제품을 상단에 안내
   - `들어가는 것만 보기` 필터 및 `적합 우선 재정렬` / `GenRank 원순위` 전환
3. **시각 도면 및 직접 치수 판정**
   - SVG 정면 입구 단면도와 내부 평면도에 공간 외경(점선)·여유 간격선·제품 박스(실선) 표시
   - 6방향 회전 전체 계산표, 브랜드별 치수 직접 입력·수정, URL 쿼리(`?mode=...&car=...&cat=...`) 공유

## 로컬 실행 방법

```bash
# 1) 패키지 설치
npm install

# 2) 환경 변수 파일 복사 후 키 입력 (절대 저장소에 커밋하지 마세요)
cp .env.example .env
# .env 파일에 GENRANK_API_KEY=<발급받은_키> 입력

# 3) 개발 서버 실행 (Express 프록시 + Vite)
npm run dev
```

Vercel 배포 시 프로젝트 Environment Variables에 `GENRANK_API_KEY`를 등록하면 `/api/*` Serverless Functions에서 자동으로 `Authorization: Bearer` 헤더를 붙여 호출합니다.

## 사용한 GenRank API v2 경로

모든 호출은 서버 프록시(`/api/*`)에서만 수행되며, 성공 응답에 `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` 헤더를 설정합니다.

| 앱 프록시 경로 | GenRank v2 원본 경로 | 용도 |
| --- | --- | --- |
| `GET /api/categories?q=검색어` | `GET /categories?language=ko&q=...` | 한국어 카테고리 검색 |
| `GET /api/rankings?key=카테고리키` | `GET /categories/{key}/rankings?language=ko` | 카테고리별 AI 브랜드 순위 |
| `GET /api/questions?key=카테고리키` | `GET /categories/{key}/questions?language=ko` | 측정에 사용된 관련 질문 목록 |
| `GET /api/entity?id=브랜드ID` | `GET /entities/{id}?language=ko` | 브랜드별 AI 언급 현황·출처 URL |

## 치수 계산 규칙

1. **6방향 회전**: 제품 `(W, D, H)`를 6가지 축 조합 `(W,D,H)`, `(D,W,H)`, `(W,H,D)`, `(H,W,D)`, `(D,H,W)`, `(H,D,W)`으로 배치해 검사합니다.
2. **세워서 운반 필수**: 토글이 켜지면 높이(`H`) 축이 고정된 `(W,D,H)`, `(D,W,H)` 2방향만 허용합니다.
3. **내부·입구 분리 검사**: 내부 적재 공간(`폭 × 길이 × 높이`)과 개구부(`트렁크 입구` 또는 `현관문·엘리베이터 유효폭 × 높이`)를 각각 따로 통과 판정합니다.
4. **여유 간격 및 등급** (기본 `3cm`, 사용자 조절 가능 `0~20cm`):
   - 각 축 여유 = `공간 치수 - 여유 간격 - 제품 치수`
   - 최소 여유 `< 0cm` → **불가**
   - `0cm <=` 최소 여유 `< 5cm` → **빠듯함**
   - 최소 여유 `>= 5cm` → **여유**
5. **데이터 투명성**: `src/data/dimensions.ts`의 모든 치수에는 `source`(출처)와 `status`(`official` | `measured` | `sample_pending`)가 명시되어 있으며, API 오류·키 미설정 시 가짜 순위를 표시하지 않고 안내 화면을 띄웁니다.

import type { SpacePreset } from '../types/fit.ts';

type CarBodyKind = 'kei' | 'sedan' | 'suv' | 'minivan' | 'ev';

export function inferSpaceKind(space: Pick<SpacePreset, 'id' | 'segment' | 'group'>): CarBodyKind {
  const seg = space.segment || '';
  const grp = space.group || '';
  if (seg === '경·소형' || grp.includes('경형') || grp.includes('박스카')) return 'kei';
  if (seg === '세단' || grp.includes('세단')) return 'sedan';
  if (space.id.includes('carnival') || grp.includes('미니밴')) return 'minivan';
  if (seg === '미니밴·전기' || grp.includes('전기')) return 'ev';
  return 'suv';
}

function AlloyWheel({ cx, cy, r = 5.6 }: { cx: number; cy: number; r?: number }) {
  const rimR = r * 0.62;
  const hubR = r * 0.24;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#2A2926" stroke="#1A1A18" strokeWidth="0.9" />
      <circle cx={cx} cy={cy} r={rimR} fill="#F4F2EC" stroke="#63615A" strokeWidth="0.8" />
      <line x1={cx - rimR} y1={cy} x2={cx + rimR} y2={cy} stroke="#8A8579" strokeWidth="0.6" />
      <line x1={cx} y1={cy - rimR} x2={cx} y2={cy + rimR} stroke="#8A8579" strokeWidth="0.6" />
      <circle cx={cx} cy={cy} r={hubR} fill="#1A1A18" stroke="none" />
    </g>
  );
}

/**
 * 자동차 취급설명서 / 카탈로그 제원도 스타일의 차급별 정교한 SVG 실루엣.
 * 도면지 톤(#F4F2EC / #1A1A18)과 틴팅 유리면, 휠/림, 접지 그림자를 유지한다.
 */
export function SpaceSilhouetteSvg({
  space,
  className = '',
  compact = false,
}: {
  space: Pick<SpacePreset, 'id' | 'segment' | 'group'>;
  className?: string;
  compact?: boolean;
}) {
  const kind = inferSpaceKind(space);

  return (
    <div
      className={`inline-flex items-center justify-center border border-[#D9D5CA] bg-[#FAF9F5] shrink-0 rounded-[2px] ${
        compact ? 'px-1 py-0.5' : 'px-1 py-0.5'
      } ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 100 50"
        className={compact ? 'w-[48px] h-[26px]' : 'w-[74px] h-[38px]'}
        fill="none"
        stroke="#1A1A18"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {/* Subtle ground contact shadow */}
        <ellipse cx="50" cy="40.5" rx="40" ry="2.2" fill="#E3E0D6" stroke="none" />
        <line x1="6" y1="40.5" x2="94" y2="40.5" stroke="#C9C4B8" strokeWidth="0.85" />

        {kind === 'kei' && (
          <>
            {/* Compact boxy hatchback / kei car */}
            <path
              d="M12 36 C10.5 35.8 10 34 10 32 L10.8 23 C11.4 18.5 14 14.5 18 13.8 L52 13 C58 13 64 17.5 70 22 L84 24 C87.5 24.7 89 27.5 89 31 L88.5 35 C88 36 87 36.4 85 36.4 Z"
              fill="#FFFFFF"
            />
            {/* Tinted greenhouse */}
            <path
              d="M16.5 21.8 L19.2 16.5 L51.5 15.8 C56 15.8 60.5 18.5 64.5 21.8 Z"
              fill="#E8E5DC"
              stroke="#63615A"
              strokeWidth="0.95"
            />
            <line x1="36" y1="16.1" x2="36" y2="21.8" stroke="#63615A" strokeWidth="0.95" />
            <line x1="17" y1="26.5" x2="72" y2="26.5" stroke="#D9D5CA" strokeWidth="0.8" />
            {/* Rear hatch highlight */}
            <path d="M12 21.8 L11 33.5" stroke="#1B5E3C" strokeWidth="1.65" />
            {/* Door handle & lamp */}
            <line x1="39" y1="24.2" x2="43.5" y2="24.2" stroke="#63615A" strokeWidth="1" />
            <path d="M84 25.5 L88 26.5" stroke="#63615A" strokeWidth="1.2" />
            <AlloyWheel cx={25} cy={36.2} r={5.2} />
            <AlloyWheel cx={74} cy={36.2} r={5.2} />
          </>
        )}

        {kind === 'sedan' && (
          <>
            {/* Sculpted fastback/sedan roofline & C-pillar */}
            <path
              d="M8 35.6 C7 35 6.8 33 7.4 30.8 L8.5 25 C9.2 22.8 11.5 21.8 15 21.4 L26 20.5 C32 16.2 38.5 13.5 47 13.5 L61 13.8 C67 14 72 17.5 76.5 21.2 L88 23.2 C91.2 24 92.8 26.8 93 30.6 L92.6 34.4 C92.2 35.5 91 36 89 36 Z"
              fill="#FFFFFF"
            />
            {/* Tinted greenhouse glass */}
            <path
              d="M31.5 20.5 C36 17.2 41 15.8 47.5 15.8 L60.2 16 C64.8 16.2 68.8 18.6 72 21.2 Z"
              fill="#E8E5DC"
              stroke="#63615A"
              strokeWidth="0.95"
            />
            <line x1="50" y1="15.9" x2="49.5" y2="20.9" stroke="#63615A" strokeWidth="0.95" />
            {/* Trunk decklid & beltline crease */}
            <path d="M9.5 23 L25.5 21.5" stroke="#1B5E3C" strokeWidth="1.65" />
            <path d="M13 27.2 Q48 25.4 88 27" stroke="#D9D5CA" strokeWidth="0.8" />
            {/* Tail lamp & door handles */}
            <path d="M8.5 24.4 L14 24.2" stroke="#63615A" strokeWidth="1.3" />
            <line x1="38" y1="23.5" x2="42.5" y2="23.4" stroke="#63615A" strokeWidth="1" />
            <line x1="54" y1="23.5" x2="58.5" y2="23.4" stroke="#63615A" strokeWidth="1" />
            <path d="M88.5 25.4 L92.2 26.5" stroke="#63615A" strokeWidth="1.1" />
            <AlloyWheel cx={25.5} cy={35.8} r={5.5} />
            <AlloyWheel cx={75.5} cy={35.8} r={5.5} />
          </>
        )}

        {kind === 'suv' && (
          <>
            {/* Modern SUV with subtle roof rail & spoiler */}
            <path
              d="M9 35.6 C8 34.8 8 33 8.2 30.5 L9.5 21 C10.4 16 13.5 13 18.5 12.6 L56 12.5 C61.5 12.6 66.5 16.5 72.5 21.2 L87 22.8 C90.6 23.4 92.2 26 92.4 30 L92 34.4 C91.6 35.5 90.4 36 88.2 36 Z"
              fill="#FFFFFF"
            />
            {/* Roof rail line */}
            <line x1="20" y1="10.8" x2="54" y2="10.8" stroke="#8A8579" strokeWidth="1" />
            {/* Tinted greenhouse */}
            <path
              d="M15.5 20.8 C16.6 17.5 18.8 15.6 22 15.4 L55.2 15.3 C59.8 15.4 64 17.8 68 21.1 Z"
              fill="#E8E5DC"
              stroke="#63615A"
              strokeWidth="0.95"
            />
            <line x1="36" y1="15.4" x2="36" y2="20.9" stroke="#63615A" strokeWidth="0.95" />
            <line x1="51" y1="15.4" x2="52" y2="20.9" stroke="#63615A" strokeWidth="0.95" />
            {/* Rear tailgate accent */}
            <path d="M11 16 L8.6 31.8" stroke="#1B5E3C" strokeWidth="1.65" />
            {/* Rocker cladding & crease */}
            <path d="M12 26.8 Q49 25.5 87 26.8" stroke="#D9D5CA" strokeWidth="0.8" />
            <line x1="33" y1="33.5" x2="67" y2="33.5" stroke="#B8B3A6" strokeWidth="1.1" />
            <line x1="39.5" y1="23.4" x2="44" y2="23.4" stroke="#63615A" strokeWidth="1" />
            <line x1="54.5" y1="23.4" x2="59" y2="23.4" stroke="#63615A" strokeWidth="1" />
            <AlloyWheel cx={25} cy={35.6} r={6} />
            <AlloyWheel cx={75.5} cy={35.6} r={6} />
          </>
        )}

        {kind === 'minivan' && (
          <>
            {/* Spacious MPV / Carnival silhouette */}
            <path
              d="M7.5 35.8 C6.8 35 6.8 33 7 30.5 L7.6 17.5 C8.2 13 11 11 16 11 L61 11 C66 11.2 70.5 15.8 75.5 21.5 L88 23 C91.2 23.6 92.8 26.4 93 30.5 L92.6 34.4 C92.2 35.4 91 36 89 36 Z"
              fill="#FFFFFF"
            />
            {/* Long tinted panoramic greenhouse */}
            <path
              d="M12.5 20.5 L13.8 14.5 C14.2 13.8 15.2 13.6 16.5 13.6 L60 13.6 C63.8 13.8 67.5 16.8 71.2 21 Z"
              fill="#E8E5DC"
              stroke="#63615A"
              strokeWidth="0.95"
            />
            <line x1="31" y1="13.6" x2="31" y2="20.6" stroke="#63615A" strokeWidth="0.95" />
            <line x1="50" y1="13.6" x2="50" y2="20.8" stroke="#63615A" strokeWidth="0.95" />
            {/* Vertical tailgate accent */}
            <path d="M8.6 13.5 L7.6 32" stroke="#1B5E3C" strokeWidth="1.65" />
            <path d="M12 26.8 L88 26.8" stroke="#D9D5CA" strokeWidth="0.8" />
            <line x1="40" y1="23.5" x2="45" y2="23.5" stroke="#63615A" strokeWidth="1" />
            <line x1="54" y1="23.5" x2="58.5" y2="23.5" stroke="#63615A" strokeWidth="1" />
            <AlloyWheel cx={24} cy={35.8} r={5.6} />
            <AlloyWheel cx={76.5} cy={35.8} r={5.6} />
          </>
        )}

        {kind === 'ev' && (
          <>
            {/* Sleek EV crossover/fastback (Ioniq 5 / Model Y / EV6) */}
            <path
              d="M8.5 35.6 C7.5 35 7.4 33 8 30.8 L10.2 23.8 C12.2 20.5 18 16.2 27.5 14 L52 12.8 C60 12.8 68 16.5 76 21.4 L88.2 23.5 C91.2 24.4 92.6 27 92.8 30.8 L92.4 34.4 C92 35.5 90.8 36 88.8 36 Z"
              fill="#FFFFFF"
            />
            {/* Flush panoramic EV glass */}
            <path
              d="M21 20.6 C27.5 17 35 15.2 44.5 15.2 L56.5 15.3 C62.5 15.5 67.5 17.8 71.5 21 Z"
              fill="#E8E5DC"
              stroke="#63615A"
              strokeWidth="0.95"
            />
            <line x1="46.5" y1="15.2" x2="46.5" y2="20.8" stroke="#63615A" strokeWidth="0.95" />
            {/* Fastback hatch opening accent */}
            <path d="M11 23 C14 19.8 19.5 16.6 26.5 14.3" stroke="#1B5E3C" strokeWidth="1.65" />
            <path d="M14 27 L87 26.5" stroke="#D9D5CA" strokeWidth="0.8" />
            <line x1="38" y1="23.4" x2="42" y2="23.4" stroke="#8A8579" strokeWidth="1.1" />
            <AlloyWheel cx={25.5} cy={35.6} r={5.9} />
            <AlloyWheel cx={75.5} cy={35.6} r={5.9} />
          </>
        )}
      </svg>
    </div>
  );
}

type ProductIconKind = 'stroller' | 'carseat' | 'luggage' | 'camping' | 'golf' | 'box';

function matchProductKindText(raw: string): ProductIconKind {
  const s = raw.toLowerCase();
  if (
    s.includes('카시트') ||
    s.includes('carseat') ||
    s.includes('car seat') ||
    s.includes('isofix') ||
    s.includes('solution') ||
    s.includes('솔루션') ||
    s.includes('sirona') ||
    s.includes('시로나') ||
    s.includes('dualfix') ||
    s.includes('듀얼픽스') ||
    s.includes('onefix') ||
    s.includes('원픽스') ||
    s.includes('브라이텍스') ||
    s.includes('britax') ||
    s.includes('다이치') ||
    s.includes('daiichi')
  ) {
    return 'carseat';
  }
  if (
    s.includes('유모차') ||
    s.includes('stroller') ||
    s.includes('요요') ||
    s.includes('yoyo') ||
    s.includes('부가부') ||
    s.includes('bugaboo') ||
    s.includes('드래곤플라이') ||
    s.includes('dragonfly') ||
    s.includes('폭스') ||
    s.includes('fox') ||
    s.includes('버터플라이') ||
    s.includes('butterfly') ||
    s.includes('프리암') ||
    s.includes('priam') ||
    s.includes('줄즈') ||
    s.includes('joolz') ||
    s.includes('에어+') ||
    s.includes('에어플러스') ||
    s.includes('잉글레시나') ||
    s.includes('inglesina') ||
    s.includes('퀴드') ||
    s.includes('실버크로스') ||
    s.includes('silver cross') ||
    s.includes('어파베이비') ||
    s.includes('uppababy') ||
    s.includes('비스타') ||
    s.includes('크루즈') ||
    s.includes('리안') ||
    s.includes('ryan')
  ) {
    return 'stroller';
  }
  if (
    s.includes('캐리어') ||
    s.includes('luggage') ||
    s.includes('리모와') ||
    s.includes('rimowa') ||
    s.includes('샘소나이트') ||
    s.includes('쌤소나이트') ||
    s.includes('samsonite') ||
    s.includes('c-lite') ||
    s.includes('체크인')
  ) {
    return 'luggage';
  }
  if (
    s.includes('골프') ||
    s.includes('golf') ||
    s.includes('캐디백') ||
    s.includes('보스턴백')
  ) {
    return 'golf';
  }
  if (
    s.includes('캠핑') ||
    s.includes('camping') ||
    s.includes('헬리녹스') ||
    s.includes('helinox') ||
    s.includes('스노우피크') ||
    s.includes('snow peak') ||
    s.includes('snowpeak') ||
    s.includes('콜맨') ||
    s.includes('coleman') ||
    s.includes('예티') ||
    s.includes('yeti') ||
    s.includes('체어원') ||
    s.includes('테이블원') ||
    s.includes('롤테이블') ||
    s.includes('체어') ||
    s.includes('테이블') ||
    s.includes('텐트') ||
    s.includes('어메니티돔') ||
    s.includes('엔트리팩') ||
    s.includes('투룸') ||
    s.includes('2룸') ||
    s.includes('쿨러') ||
    s.includes('툰드라') ||
    s.includes('igt') ||
    s.includes('ck-080') ||
    s.includes('sde-001') ||
    s.includes('파우치') ||
    s.includes('캐리백')
  ) {
    return 'camping';
  }
  return 'box';
}

function inferProductKind(hint: string, label: string): ProductIconKind {
  const fromLabel = matchProductKindText(label);
  if (fromLabel !== 'box') return fromLabel;
  return matchProductKindText(hint);
}

export function ProductThumbnailSvg({
  categoryHint = '',
  label = '',
}: {
  categoryHint?: string;
  label?: string;
}) {
  const kind = inferProductKind(categoryHint, label);

  return (
    <div
      className="w-10 h-10 shrink-0 inline-flex items-center justify-center border border-[#D9D5CA] bg-[#FAF9F5] rounded-[2px]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-6 h-6 text-[#1A1A18]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'stroller' && (
          <>
            <path d="M10 11 L15 11 L20 25 L31 25" />
            <path d="M16 17 L28 17 L30 22 L19 22 Z" fill="#FFFFFF" />
            <path d="M16 17 A7 7 0 0 1 23 10" stroke="#63615A" />
            <circle cx="19" cy="29.5" r="3" fill="#FFFFFF" />
            <circle cx="30" cy="29.5" r="3" fill="#FFFFFF" />
          </>
        )}
        {kind === 'carseat' && (
          <>
            <path d="M14 9 L20 9 L22 23 L30 23 L30 28 L15 28 Z" fill="#FFFFFF" />
            <path d="M13 28 L29 28 L27 32 L15 32 Z" />
            <line x1="20" y1="13" x2="22" y2="21" stroke="#63615A" strokeWidth="1.1" />
          </>
        )}
        {kind === 'luggage' && (
          <>
            <path d="M16 12 L16 8 L24 8 L24 12" stroke="#63615A" />
            <rect x="11" y="12" width="18" height="20" rx="1.5" fill="#FFFFFF" />
            <line x1="16" y1="15" x2="16" y2="29" stroke="#D9D5CA" />
            <line x1="24" y1="15" x2="24" y2="29" stroke="#D9D5CA" />
            <circle cx="15" cy="34" r="1.5" fill="#1A1A18" stroke="none" />
            <circle cx="25" cy="34" r="1.5" fill="#1A1A18" stroke="none" />
          </>
        )}
        {kind === 'camping' && (
          <>
            <path d="M6 31 L20 11 L34 31 Z" fill="#FFFFFF" />
            <path d="M16 31 L20 22 L24 31" stroke="#63615A" />
            <line x1="4" y1="31" x2="36" y2="31" stroke="#D9D5CA" />
          </>
        )}
        {kind === 'golf' && (
          <>
            <path d="M15 14 L25 14 L24 33 L16 33 Z" fill="#FFFFFF" />
            <line x1="18" y1="14" x2="16" y2="8" stroke="#63615A" />
            <line x1="21" y1="14" x2="22" y2="7" stroke="#63615A" />
            <rect x="24" y="19" width="4" height="9" fill="#F4F2EC" />
            <line x1="15" y1="20" x2="25" y2="20" stroke="#63615A" strokeWidth="1" />
          </>
        )}
        {kind === 'box' && (
          <>
            <path d="M20 7 L32 13.5 L32 26.5 L20 33 L8 26.5 L8 13.5 Z" fill="#FFFFFF" />
            <path d="M8 13.5 L20 20 L32 13.5 M20 20 L20 33" stroke="#63615A" strokeWidth="1.1" />
          </>
        )}
      </svg>
    </div>
  );
}

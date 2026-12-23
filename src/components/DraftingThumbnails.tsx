import type { SpacePreset } from '../types/fit.ts';

type CarBodyKind = 'kei' | 'sedan' | 'suv' | 'minivan' | 'ev' | 'door' | 'elevator';

function inferSpaceKind(space: SpacePreset): CarBodyKind {
  if (space.mode === 'home') {
    return space.id.includes('elevator') || space.group.includes('엘리베이터') ? 'elevator' : 'door';
  }
  const seg = space.segment || '';
  const grp = space.group || '';
  if (seg === '경·소형' || grp.includes('경형')) return 'kei';
  if (seg === '세단' || grp.includes('세단')) return 'sedan';
  if (space.id.includes('carnival') || grp.includes('미니밴')) return 'minivan';
  if (seg === '미니밴·전기' || grp.includes('전기')) return 'ev';
  return 'suv';
}

export function SpaceSilhouetteSvg({ space, className = '' }: { space: SpacePreset; className?: string }) {
  const kind = inferSpaceKind(space);

  return (
    <div
      className={`inline-flex items-center justify-center border border-[#D9D5CA] bg-[#FAF9F5] shrink-0 rounded-[2px] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 88 46" className="w-[68px] h-[36px] text-[#1A1A18]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        {kind === 'kei' && (
          <>
            <path d="M12 32 L12 20 L18 12 L52 12 L64 20 L74 22 L76 32 Z" fill="#FFFFFF" />
            <path d="M22 15 L48 15 L56 20 L22 20 Z" stroke="#63615A" strokeWidth="1.1" />
            <line x1="12" y1="20" x2="12" y2="32" stroke="#1B5E3C" strokeWidth="1.8" />
            <circle cx="24" cy="33" r="5" fill="#F4F2EC" />
            <circle cx="64" cy="33" r="5" fill="#F4F2EC" />
            <line x1="6" y1="38" x2="82" y2="38" stroke="#D9D5CA" strokeWidth="1" />
          </>
        )}
        {kind === 'sedan' && (
          <>
            <path d="M8 32 L10 22 L24 20 L34 13 L56 13 L68 21 L80 23 L80 32 Z" fill="#FFFFFF" />
            <path d="M35 16 L54 16 L62 21 L29 21 Z" stroke="#63615A" strokeWidth="1.1" />
            <line x1="10" y1="22" x2="24" y2="20" stroke="#1B5E3C" strokeWidth="1.8" />
            <circle cx="24" cy="33" r="5" fill="#F4F2EC" />
            <circle cx="65" cy="33" r="5" fill="#F4F2EC" />
            <line x1="5" y1="38" x2="83" y2="38" stroke="#D9D5CA" strokeWidth="1" />
          </>
        )}
        {kind === 'suv' && (
          <>
            <path d="M10 32 L12 14 L54 14 L65 21 L78 23 L78 32 Z" fill="#FFFFFF" />
            <path d="M17 17 L51 17 L59 22 L17 22 Z" stroke="#63615A" strokeWidth="1.1" />
            <line x1="10" y1="15" x2="10" y2="31" stroke="#1B5E3C" strokeWidth="1.8" />
            <circle cx="24" cy="33" r="5.3" fill="#F4F2EC" />
            <circle cx="64" cy="33" r="5.3" fill="#F4F2EC" />
            <line x1="5" y1="38" x2="83" y2="38" stroke="#D9D5CA" strokeWidth="1" />
          </>
        )}
        {kind === 'minivan' && (
          <>
            <path d="M8 32 L9 12 L62 12 L71 21 L80 23 L80 32 Z" fill="#FFFFFF" />
            <path d="M14 15 L59 15 L65 21 L14 21 Z" stroke="#63615A" strokeWidth="1.1" />
            <line x1="36" y1="15" x2="36" y2="21" stroke="#63615A" strokeWidth="1" />
            <line x1="8" y1="13" x2="8" y2="31" stroke="#1B5E3C" strokeWidth="1.8" />
            <circle cx="23" cy="33" r="5.2" fill="#F4F2EC" />
            <circle cx="66" cy="33" r="5.2" fill="#F4F2EC" />
            <line x1="4" y1="38" x2="84" y2="38" stroke="#D9D5CA" strokeWidth="1" />
          </>
        )}
        {kind === 'ev' && (
          <>
            <path d="M9 32 L13 21 L32 13 L56 14 L70 21 L79 24 L79 32 Z" fill="#FFFFFF" />
            <path d="M22 20 L34 16 L54 16 L63 21 Z" stroke="#63615A" strokeWidth="1.1" />
            <line x1="12" y1="21" x2="29" y2="14" stroke="#1B5E3C" strokeWidth="1.8" />
            <circle cx="24" cy="33" r="5.1" fill="#F4F2EC" />
            <circle cx="64" cy="33" r="5.1" fill="#F4F2EC" />
            <line x1="5" y1="38" x2="83" y2="38" stroke="#D9D5CA" strokeWidth="1" />
          </>
        )}
        {kind === 'door' && (
          <>
            <rect x="28" y="6" width="32" height="33" fill="#FFFFFF" stroke="#1A1A18" strokeWidth="1.4" />
            <rect x="31" y="9" width="26" height="30" fill="none" stroke="#1B5E3C" strokeWidth="1.1" strokeDasharray="3 2" />
            <circle cx="52" cy="25" r="1.8" fill="#1A1A18" stroke="none" />
            <line x1="14" y1="39" x2="74" y2="39" stroke="#B8B3A6" strokeWidth="1" />
          </>
        )}
        {kind === 'elevator' && (
          <>
            <rect x="22" y="6" width="44" height="33" fill="#FFFFFF" stroke="#1A1A18" strokeWidth="1.4" />
            <line x1="44" y1="6" x2="44" y2="39" stroke="#1A1A18" strokeWidth="1.2" />
            <path d="M40 22 L35 22 M37 20 L35 22 L37 24" stroke="#63615A" strokeWidth="1" />
            <path d="M48 22 L53 22 M51 20 L53 22 L51 24" stroke="#63615A" strokeWidth="1" />
            <line x1="12" y1="39" x2="76" y2="39" stroke="#B8B3A6" strokeWidth="1" />
          </>
        )}
      </svg>
    </div>
  );
}

type ProductIconKind =
  | 'stroller'
  | 'carseat'
  | 'luggage'
  | 'camping'
  | 'golf'
  | 'fridge'
  | 'washer'
  | 'tv'
  | 'robovac'
  | 'box';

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
    s.includes('아이스핀') ||
    s.includes('조이')
  ) {
    return 'carseat';
  }
  if (
    s.includes('로봇청소기') ||
    s.includes('청소기') ||
    s.includes('robovac') ||
    s.includes('로보락') ||
    s.includes('roborock') ||
    s.includes('에코백스') ||
    s.includes('드리미') ||
    s.includes('올인원 스테이션')
  ) {
    return 'robovac';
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
    s.includes('에어플러스')
  ) {
    return 'stroller';
  }
  if (
    s.includes('캐리어') ||
    s.includes('luggage') ||
    s.includes('리모와') ||
    s.includes('rimowa') ||
    s.includes('샘소나이트') ||
    s.includes('samsonite')
  ) {
    return 'luggage';
  }
  if (s.includes('골프') || s.includes('golf') || s.includes('캐디백')) {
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
    s.includes('예티') ||
    s.includes('yeti') ||
    s.includes('체어원') ||
    s.includes('테이블원') ||
    s.includes('롤테이블') ||
    s.includes('체어') ||
    s.includes('테이블') ||
    s.includes('텐트') ||
    s.includes('어메니티돔') ||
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
  if (
    s.includes('tv') ||
    s.includes('oled') ||
    s.includes('qled') ||
    s.includes('티비') ||
    s.includes('s90d') ||
    s.includes('qn90d') ||
    s.includes('65c4') ||
    s.includes('77c4') ||
    s.includes('83c4')
  ) {
    return 'tv';
  }
  if (
    s.includes('냉장고') ||
    s.includes('fridge') ||
    s.includes('디오스') ||
    s.includes('오브제') ||
    s.includes('비스포크') ||
    s.includes('fit & max') ||
    s.includes('fitmax') ||
    s.includes('t876') ||
    s.includes('m626')
  ) {
    return 'fridge';
  }
  if (s.includes('세탁') || s.includes('건조') || s.includes('washer')) {
    return 'washer';
  }
  return 'box';
}

function inferProductKind(hint: string, label: string): ProductIconKind {
  // Always identify icon by the product's own brand/model first so active category filters never override it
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
      className="w-11 h-11 shrink-0 inline-flex items-center justify-center border border-[#D9D5CA] bg-[#FAF9F5] rounded-[2px]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 40 40" className="w-7 h-7 text-[#1A1A18]" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round">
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
        {kind === 'fridge' && (
          <>
            <rect x="11" y="6" width="18" height="28" fill="#FFFFFF" />
            <line x1="20" y1="6" x2="20" y2="34" stroke="#1A1A18" strokeWidth="1" />
            <line x1="11" y1="21" x2="29" y2="21" stroke="#1A1A18" strokeWidth="1" />
            <line x1="18" y1="13" x2="18" y2="18" stroke="#63615A" />
            <line x1="22" y1="13" x2="22" y2="18" stroke="#63615A" />
          </>
        )}
        {kind === 'washer' && (
          <>
            <rect x="10" y="7" width="20" height="26" fill="#FFFFFF" />
            <line x1="10" y1="13" x2="30" y2="13" stroke="#63615A" strokeWidth="1" />
            <circle cx="20" cy="23" r="6" fill="#F4F2EC" />
            <circle cx="26" cy="10" r="1" fill="#1A1A18" stroke="none" />
          </>
        )}
        {kind === 'tv' && (
          <>
            <rect x="6" y="10" width="28" height="17" fill="#FFFFFF" />
            <line x1="16" y1="27" x2="14" y2="32" stroke="#63615A" />
            <line x1="24" y1="27" x2="26" y2="32" stroke="#63615A" />
            <line x1="12" y1="32" x2="28" y2="32" />
          </>
        )}
        {kind === 'robovac' && (
          <>
            <rect x="13" y="8" width="14" height="15" fill="#FFFFFF" />
            <circle cx="20" cy="27" r="7.5" fill="#FFFFFF" />
            <circle cx="20" cy="27" r="2.2" stroke="#63615A" />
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

import { ArrowRight, ArrowRightLeft, ExternalLink } from 'lucide-react';
import { formatCm } from '../lib/fitEngine.ts';
import {
  GENRANK_BASE_URL,
  type CabinBaggageSummary,
  type CarPassRateRow,
  type FeaturedSwapExample,
} from '../lib/realFindings.ts';

interface RealFindingsPanelProps {
  carPassRates: CarPassRateRow[];
  cabinCheck: CabinBaggageSummary;
  swapExample: FeaturedSwapExample | null;
  activeCarId: string;
  onSelectCar: (carId: string) => void;
  onTrySwapExample: (carId: string, specId: string) => void;
}

function verdictKo(verdict: string): string {
  if (verdict === 'ok') return '여유';
  if (verdict === 'tight') return '빠듯함';
  if (verdict === 'no') return '불가';
  return '미등록';
}

export function RealFindingsPanel({
  carPassRates,
  cabinCheck,
  swapExample,
  activeCarId,
  onSelectCar,
  onTrySwapExample,
}: RealFindingsPanelProps) {
  const ray = carPassRates.find((r) => r.carId === 'kia-ray');
  const avante = carPassRates.find((r) => r.carId === 'avante-cn7');
  const portableItems = cabinCheck.items.filter((i) => i.isPortableOrCompact);

  return (
    <section
      id="real-findings"
      className="border border-[#D9D5CA] bg-[#FFFFFF] p-4 sm:p-5 space-y-4 scroll-mt-16 min-w-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EAE7DF]">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] font-semibold text-[#1A1A18] bg-[#F4F2EC] border border-[#D9D5CA] px-1.5 py-0.5 shrink-0">
              실측 계산 리포트
            </span>
            <h2 className="text-[14px] sm:text-[15px] font-bold text-[#1A1A18] break-keep">
              공식 제원 32종으로 확인한 의외의 결과
            </h2>
          </div>
          <p className="text-[11px] text-[#63615A] break-keep">
            data/official-specs.json 공식 제원 32종 × data/cars.json 참고치 기준 <span className="font-mono">fitEngine</span> 실시간 계산 결과 (여유 간격 3cm)
          </p>
        </div>

        <a
          href={`${GENRANK_BASE_URL}/c/products-baby-strollers`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
        >
          GenRank 유모차 순위
          <ExternalLink className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* (a) 5-Car Pass Rate Table */}
        <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 space-y-3 min-w-0">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12.5px] font-bold text-[#1A1A18]">
                A · 대표 5개 차종 공식 제원 통과율
              </h3>
              <a
                href={`${GENRANK_BASE_URL}/c/products-sports-camping`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                GenRank 캠핑
              </a>
            </div>
            {ray && avante && (
              <p className="text-[12px] text-[#1A1A18] leading-snug break-keep">
                경차 박스카 <strong className="font-bold">기아 레이({ray.passed}/{ray.total}, {ray.passPct.toFixed(1)}%)</strong>가 준중형 세단{' '}
                <strong className="font-bold">아반떼 CN7({avante.passed}/{avante.total}, {avante.passPct.toFixed(1)}%)</strong>보다 더 많이 들어갑니다.
              </p>
            )}
          </div>

          <div className="overflow-x-auto border-t border-[#EAE7DF]">
            <table className="w-full text-[11.5px] border-collapse min-w-[300px]">
              <thead>
                <tr className="border-b border-[#D9D5CA] text-[#63615A] text-left">
                  <th className="py-1.5 pr-2 font-medium">차종</th>
                  <th className="py-1.5 px-2 font-medium w-[34%]">통과 비율</th>
                  <th className="py-1.5 pl-2 font-medium text-right whitespace-nowrap">통과/전체</th>
                  <th className="py-1.5 pl-2 font-medium text-right whitespace-nowrap">페이지</th>
                </tr>
              </thead>
              <tbody>
                {carPassRates.map((row) => {
                  const isActive = row.carId === activeCarId;
                  const barColor =
                    row.passPct >= 90
                      ? '#1B5E3C'
                      : row.passPct >= 75
                        ? '#A35B0E'
                        : '#A62E22';
                  return (
                    <tr
                      key={row.carId}
                      className={`border-b border-[#EAE7DF] last:border-b-0 ${isActive ? 'bg-[#FFFFFF]' : ''}`}
                    >
                      <td className="py-2 pr-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => onSelectCar(row.carId)}
                          className="text-left hover:underline underline-offset-2 cursor-pointer"
                        >
                          <div className={`font-semibold truncate ${isActive ? 'text-[#1B5E3C]' : 'text-[#1A1A18]'}`}>
                            {row.carName}
                          </div>
                          <div className="text-[10px] text-[#63615A]">{row.group}</div>
                        </button>
                      </td>
                      <td className="py-2 px-2">
                        <div className="h-2.5 w-full bg-[#EAE7DF] border border-[#D9D5CA]">
                          <div
                            className="h-full"
                            style={{ width: `${row.passPct}%`, backgroundColor: barColor }}
                          />
                        </div>
                        <div className="text-[9.5px] font-mono tabular-nums text-[#63615A] mt-0.5 whitespace-nowrap">
                          여유 {row.okCount} · 빠듯 {row.tightCount} · 불가 {row.failCount}
                        </div>
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="font-bold text-[#1A1A18]">{row.passPct.toFixed(1)}%</span>
                        <span className="block text-[10px] text-[#63615A]">
                          {row.passed}/{row.total}
                        </span>
                      </td>
                      <td className="py-2 pl-2 text-right whitespace-nowrap">
                        <a
                          href={`/car/${encodeURIComponent(row.carId)}`}
                          className="text-[10.5px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2"
                        >
                          표 보기
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-[10.5px] text-[#63615A] leading-relaxed break-keep">
            ※ 쏘렌토·모델 Y·카니발에서도 31/32인 이유는 길이 128cm의 스노우피크 테이크 체어 롱(LV-086)이 직선 적재 폭을 초과하기 때문입니다.
          </p>
        </article>

        {/* (b) Cabin Baggage 55×40×20 cm Check */}
        <article className="border border-[#D9D5CA] bg-[#FAF9F5] p-3.5 space-y-3 min-w-0">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[12.5px] font-bold text-[#1A1A18]">
                B · 기내 반입 기준(55×40×20 cm) 초과 검증
              </h3>
              <a
                href={`${GENRANK_BASE_URL}/c/products-baby-strollers`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10.5px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                GenRank 출처
              </a>
            </div>
            <p className="text-[12px] text-[#1A1A18] leading-snug break-keep">
              휴대용·절충형 <strong className="font-mono font-bold text-[#A62E22]">{cabinCheck.portableExceedCount}/{cabinCheck.portableCount}종</strong>
              (전체 공식 유모차 <strong className="font-mono">{cabinCheck.exceedStrollers}/{cabinCheck.totalStrollers}종</strong>)이 일반 항공사 대표 기준 55×40×20 cm(3축 정렬)를 초과합니다.
            </p>
          </div>

          <div className="overflow-x-auto border-t border-[#EAE7DF] max-h-[230px] overflow-y-auto">
            <table className="w-full text-[11px] border-collapse min-w-[330px]">
              <thead className="sticky top-0 bg-[#FAF9F5]">
                <tr className="border-b border-[#D9D5CA] text-[#63615A] text-left">
                  <th className="py-1.5 pr-2 font-medium">모델</th>
                  <th className="py-1.5 px-1.5 font-medium whitespace-nowrap">공식 접이(cm)</th>
                  <th className="py-1.5 px-1.5 font-medium">초과 축</th>
                  <th className="py-1.5 pl-1.5 font-medium text-right whitespace-nowrap">근거</th>
                </tr>
              </thead>
              <tbody>
                {portableItems.map((item) => (
                  <tr key={item.specId} className="border-b border-[#EAE7DF] last:border-b-0">
                    <td className="py-1.5 pr-2">
                      <a
                        href={`/item/${encodeURIComponent(item.specId)}`}
                        className="font-semibold text-[#1A1A18] hover:underline underline-offset-2 break-keep"
                      >
                        {item.brand} {item.modelName.replace(/\s*\([^)]*\)\s*/g, '')}
                      </a>
                    </td>
                    <td className="py-1.5 px-1.5 font-mono tabular-nums text-[#63615A] whitespace-nowrap">
                      {item.sortedDims.join('×')}
                    </td>
                    <td className="py-1.5 px-1.5 font-mono tabular-nums text-[#A62E22] font-medium">
                      {item.overLabels.length > 0 ? (
                        <span className="whitespace-nowrap">
                          {item.overLabels[0]}
                          {item.overLabels.length > 1 ? ` 외 ${item.overLabels.length - 1}` : ''}
                        </span>
                      ) : (
                        <span className="text-[#1B5E3C] whitespace-nowrap">기준 내</span>
                      )}
                    </td>
                    <td className="py-1.5 pl-1.5 text-right whitespace-nowrap">
                      {item.sourceUrl ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[10.5px] text-[#63615A] hover:text-[#1A1A18] underline underline-offset-2"
                        >
                          공식
                        </a>
                      ) : (
                        <span className="text-[#8A8579]">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10.5px] text-[#63615A] leading-relaxed break-keep">
            ※ 항공사별로 3변 합 115cm·IATA 56×45×25cm 등 허용 규격이 다르므로 탑승 전 이용 항공사의 최신 수하물 규정을 별도 확인하세요.
          </p>
        </article>
      </div>

      {/* Featured concrete swap proof bar */}
      {swapExample && (
        <div className="border border-[#1B5E3C] bg-[#1B5E3C]/[0.04] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="min-w-0 text-[12px] text-[#1A1A18] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 leading-snug">
            <span className="font-mono text-[10.5px] font-semibold text-[#1B5E3C] border border-[#1B5E3C]/50 px-1.5 py-0.5 whitespace-nowrap">
              대체 모델 교체 예시
            </span>
            <span className="text-[#63615A] whitespace-nowrap">{swapExample.carName}:</span>
            <strong className="font-bold whitespace-nowrap">{swapExample.fromLabel}</strong>
            <span className="font-mono tabular-nums text-[#A35B0E] font-semibold whitespace-nowrap">
              {verdictKo(swapExample.fromVerdict)} {swapExample.fromMarginCm !== null ? formatCm(swapExample.fromMarginCm, true) : ''}
            </span>
            <ArrowRight className="w-3.5 h-3.5 text-[#63615A] shrink-0" strokeWidth={1.5} aria-hidden="true" />
            <strong className="font-bold whitespace-nowrap">{swapExample.toLabel}</strong>
            <span className="font-mono tabular-nums text-[#1B5E3C] font-semibold whitespace-nowrap">
              {verdictKo(swapExample.toVerdict)} {swapExample.toMarginCm !== null ? formatCm(swapExample.toMarginCm, true) : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onTrySwapExample(swapExample.carId, swapExample.toId)}
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 bg-[#1B5E3C] text-[#FFFFFF] text-[11.5px] font-medium hover:bg-[#154A2F] cursor-pointer rounded-[2px] whitespace-nowrap shrink-0"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
            바로 비교 보기
          </button>
        </div>
      )}
    </section>
  );
}

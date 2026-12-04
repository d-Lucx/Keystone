import React, { useMemo, useRef, useState } from 'react';
import {
  CalculationResult,
  CalculatorInputs,
  YearlyProjection,
  calculateMortgageAndRentVsBuy,
  formatCurrency,
} from '../utils/mortgageMath';

interface EquityChartProps {
  inputs: CalculatorInputs;
  result: CalculationResult;
  selectedYear: number;
  onSelectYear: (year: number) => void;
  rateStressDelta?: number;
}

type ChartMode = 'wealth' | 'equity';

export function EquityChart({
  inputs,
  result,
  selectedYear,
  onSelectYear,
  rateStressDelta = 0,
}: EquityChartProps) {
  const [mode, setMode] = useState<ChartMode>('wealth');
  const [hoveredYear, setHoveredYear] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { yearly, breakEvenYear } = result;
  const activeYear = hoveredYear ?? selectedYear;
  const activePoint: YearlyProjection =
    yearly[Math.min(yearly.length - 1, Math.max(0, activeYear - 1))];

  const stressActive = rateStressDelta > 0;
  const stressResult = useMemo(() => {
    if (!stressActive) return result;
    return calculateMortgageAndRentVsBuy({
      ...inputs,
      interestRate: inputs.interestRate + rateStressDelta,
    });
  }, [inputs, rateStressDelta, stressActive, result]);

  const stressLadder = useMemo(() => {
    const baseDeltas = [0, 1.0, 1.5, 2.0];
    if (
      rateStressDelta > 0 &&
      !baseDeltas.some((d) => Math.abs(d - rateStressDelta) < 0.01)
    ) {
      baseDeltas.push(Number(rateStressDelta.toFixed(2)));
    }
    baseDeltas.sort((a, b) => a - b);

    return baseDeltas.map((delta) => {
      const sim =
        delta === 0
          ? result
          : Math.abs(delta - rateStressDelta) < 0.01
          ? stressResult
          : calculateMortgageAndRentVsBuy({
              ...inputs,
              interestRate: inputs.interestRate + delta,
            });
      return {
        delta,
        rate: inputs.interestRate + delta,
        breakEvenYear: sim.breakEvenYear,
        monthlyPI: sim.monthly.principalAndInterest,
        isSelectedShock: Math.abs(delta - rateStressDelta) < 0.01 && delta > 0,
      };
    });
  }, [inputs, rateStressDelta, result, stressResult]);

  const width = 820;
  const height = 340;
  const pad = { top: 24, right: 20, bottom: 38, left: 68 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const { yMin, yMax, ticks } = useMemo(() => {
    let minVal = 0;
    let maxVal = 100000;

    for (const d of yearly) {
      if (mode === 'wealth') {
        minVal = Math.min(minVal, d.buyerTotalWealth, d.renterPortfolio);
        maxVal = Math.max(maxVal, d.buyerTotalWealth, d.renterPortfolio);
      } else {
        minVal = 0;
        maxVal = Math.max(maxVal, d.homeValue, d.loanBalance, d.grossHomeEquity);
      }
    }

    const paddedMax = maxVal * 1.1;
    const paddedMin = minVal < 0 ? minVal * 1.15 : 0;
    const range = Math.max(1, paddedMax - paddedMin);

    const tickCount = 5;
    const step = range / (tickCount - 1);
    const niceTicks = Array.from({ length: tickCount }, (_, i) => paddedMin + step * i);

    return { yMin: paddedMin, yMax: paddedMax, ticks: niceTicks };
  }, [yearly, mode]);

  const totalYears = yearly.length;
  const xForYear = (year: number) =>
    pad.left + ((year - 1) / Math.max(1, totalYears - 1)) * plotW;

  const yForValue = (val: number) =>
    pad.top + plotH - ((val - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const buildPath = (accessor: (d: YearlyProjection) => number) =>
    yearly
      .map((d, idx) => {
        const x = xForYear(d.year);
        const y = yForValue(accessor(d));
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const buildArea = (accessor: (d: YearlyProjection) => number) => {
    if (yearly.length === 0) return '';
    const baselineY = yForValue(Math.max(0, yMin));
    const line = buildPath(accessor);
    const lastX = xForYear(yearly[yearly.length - 1].year);
    const firstX = xForYear(yearly[0].year);
    return `${line} L${lastX.toFixed(1)},${baselineY.toFixed(1)} L${firstX.toFixed(1)},${baselineY.toFixed(1)} Z`;
  };

  const handlePointerMove = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || yearly.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(pad.left, Math.min(pad.left + plotW, relX));
    const ratio = (clampedX - pad.left) / plotW;
    const yearIndex = Math.round(ratio * (totalYears - 1)) + 1;
    setHoveredYear(Math.max(1, Math.min(totalYears, yearIndex)));
  };

  const xTicks = useMemo(() => {
    if (totalYears <= 15) return [1, 3, 5, 8, 10, 12, 15].filter((y) => y <= totalYears);
    if (totalYears <= 20) return [1, 5, 10, 15, 20];
    return [1, 5, 10, 15, 20, 25, 30];
  }, [totalYears]);

  const buyPath =
    mode === 'wealth'
      ? buildPath((d) => d.buyerTotalWealth)
      : buildPath((d) => d.homeValue);
  const buyArea =
    mode === 'wealth'
      ? buildArea((d) => d.buyerTotalWealth)
      : buildArea((d) => d.grossHomeEquity);
  const secondaryPath =
    mode === 'wealth'
      ? buildPath((d) => d.renterPortfolio)
      : buildPath((d) => d.loanBalance);
  const equityLinePath =
    mode === 'equity' ? buildPath((d) => d.grossHomeEquity) : '';

  const buildStressPath = (accessor: (d: YearlyProjection) => number) =>
    stressResult.yearly
      .map((d, idx) => {
        const x = xForYear(d.year);
        const y = yForValue(accessor(d));
        return `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  const stressWealthPath =
    mode === 'wealth' && stressActive
      ? buildStressPath((d) => d.buyerTotalWealth)
      : '';

  // Break-even visual marker coordinates
  let breakEvenCoords: { x: number; y: number } | null = null;
  if (mode === 'wealth' && breakEvenYear !== null && breakEvenYear <= totalYears) {
    const clampedYr = Math.max(1, Math.min(totalYears, breakEvenYear));
    const lowIdx = Math.max(0, Math.floor(clampedYr) - 1);
    const highIdx = Math.min(yearly.length - 1, lowIdx + 1);
    const frac = clampedYr - Math.floor(clampedYr);
    const dLow = yearly[lowIdx];
    const dHigh = yearly[highIdx];
    const interpWealth =
      dLow.buyerTotalWealth + (dHigh.buyerTotalWealth - dLow.buyerTotalWealth) * frac;
    breakEvenCoords = {
      x: xForYear(clampedYr),
      y: yForValue(interpWealth),
    };
  }

  let stressBreakEvenCoords: { x: number; y: number } | null = null;
  if (
    mode === 'wealth' &&
    stressActive &&
    stressResult.breakEvenYear !== null &&
    stressResult.breakEvenYear <= totalYears
  ) {
    const clampedYr = Math.max(1, Math.min(totalYears, stressResult.breakEvenYear));
    const lowIdx = Math.max(0, Math.floor(clampedYr) - 1);
    const highIdx = Math.min(stressResult.yearly.length - 1, lowIdx + 1);
    const frac = clampedYr - Math.floor(clampedYr);
    const dLow = stressResult.yearly[lowIdx];
    const dHigh = stressResult.yearly[highIdx];
    const interpWealth =
      dLow.buyerTotalWealth + (dHigh.buyerTotalWealth - dLow.buyerTotalWealth) * frac;
    stressBreakEvenCoords = {
      x: xForYear(clampedYr),
      y: yForValue(interpWealth),
    };
  }

  const activeStressPoint =
    stressResult.yearly[Math.min(stressResult.yearly.length - 1, Math.max(0, activeYear - 1))];

  const activeX = xForYear(activePoint.year);
  const activePrimaryY =
    mode === 'wealth'
      ? yForValue(activePoint.buyerTotalWealth)
      : yForValue(activePoint.homeValue);
  const activeSecondaryY =
    mode === 'wealth'
      ? yForValue(activePoint.renterPortfolio)
      : yForValue(activePoint.loanBalance);
  const activeEquityY = yForValue(activePoint.grossHomeEquity);
  const activeStressY = yForValue(activeStressPoint.buyerTotalWealth);

  const horizonOptions = [5, 10, 15, 20, 30].filter((y) => y <= inputs.loanTermYears);

  return (
    <section
      id="equity-projection"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Long-Term Equity &amp; Wealth Projection
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'wealth'
              ? 'Net home equity (after selling costs) + cashflow surplus vs. renter portfolio'
              : 'Appreciated home value, remaining mortgage balance, and gross home equity'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Mode Segmented Switch */}
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setMode('wealth')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'wealth'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rent vs. Buy Wealth
            </button>
            <button
              type="button"
              onClick={() => setMode('equity')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'equity'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Home Equity Curve
            </button>
          </div>
        </div>
      </div>

      {/* Live Year Readout Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 px-4 bg-slate-50/80 border border-slate-200/80 rounded-lg">
        <div>
          <div className="text-xs text-slate-500">
            Inspecting Year {activePoint.year}
            {hoveredYear === null ? ' (Selected)' : ''}
          </div>
          <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
            {mode === 'wealth'
              ? activePoint.netBuyAdvantage >= 0
                ? `Buy leads +${formatCurrency(activePoint.netBuyAdvantage, true)}`
                : `Rent leads +${formatCurrency(Math.abs(activePoint.netBuyAdvantage), true)}`
              : `Equity: ${formatCurrency(activePoint.grossHomeEquity)}`}
          </div>
        </div>

        {mode === 'wealth' ? (
          <>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-teal-700" aria-hidden="true" />
                <span>Buyer Net Wealth</span>
              </div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(activePoint.buyerTotalWealth)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-amber-600" aria-hidden="true" />
                <span>Renter Portfolio</span>
              </div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(activePoint.renterPortfolio)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">
                {stressActive
                  ? `Stressed (+${rateStressDelta.toFixed(2)}% APR)`
                  : 'Net Home Equity'}
              </div>
              <div
                className={`font-mono text-sm font-semibold mt-0.5 tabular-nums ${
                  stressActive ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {stressActive
                  ? formatCurrency(activeStressPoint.buyerTotalWealth)
                  : formatCurrency(activePoint.netHomeEquity)}
              </div>
            </div>
          </>
        ) : (
          <>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-teal-700" aria-hidden="true" />
                <span>Home Value</span>
              </div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(activePoint.homeValue)}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-2 h-2 rounded-sm bg-slate-600" aria-hidden="true" />
                <span>Loan Balance</span>
              </div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(activePoint.loanBalance)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Principal Paid to Date</div>
              <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                {formatCurrency(activePoint.cumulativePrincipalPaid)}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Interactive SVG Chart */}
      <div className="relative w-full select-none">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible touch-none cursor-crosshair"
          onMouseMove={(e) => handlePointerMove(e.clientX)}
          onMouseLeave={() => setHoveredYear(null)}
          onClick={(e) => {
            handlePointerMove(e.clientX);
            if (hoveredYear !== null) onSelectYear(hoveredYear);
          }}
          onTouchMove={(e) => {
            if (e.touches[0]) handlePointerMove(e.touches[0].clientX);
          }}
          onTouchEnd={() => setHoveredYear(null)}
          role="img"
          aria-label="Long-term home equity and rent-versus-buy wealth projection chart"
        >
          <defs>
            <linearGradient id="tealAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0F766E" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#0F766E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y Labels */}
          {ticks.map((t, i) => {
            const y = yForValue(t);
            return (
              <g key={i}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={pad.left + plotW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  {formatCurrency(t, true)}
                </text>
              </g>
            );
          })}

          {/* Zero baseline if yMin < 0 */}
          {yMin < 0 && (
            <line
              x1={pad.left}
              y1={yForValue(0)}
              x2={pad.left + plotW}
              y2={yForValue(0)}
              stroke="#94A3B8"
              strokeWidth="1"
            />
          )}

          {/* X Axis Labels */}
          {xTicks.map((yr) => {
            const x = xForYear(yr);
            return (
              <g key={yr}>
                <line
                  x1={x}
                  y1={pad.top + plotH}
                  x2={x}
                  y2={pad.top + plotH + 5}
                  stroke="#CBD5E1"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={pad.top + plotH + 22}
                  textAnchor="middle"
                  className="fill-slate-500 text-[11px] font-mono tabular-nums"
                >
                  Yr {yr}
                </text>
              </g>
            );
          })}

          {/* Shaded Area */}
          <path d={buyArea} fill="url(#tealAreaGrad)" />

          {/* Secondary Line (Renter Portfolio OR Loan Balance) */}
          <path
            d={secondaryPath}
            fill="none"
            stroke={mode === 'wealth' ? '#D97706' : '#475569'}
            strokeWidth="2.25"
            strokeDasharray={mode === 'equity' ? '5 4' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Primary Line (Buyer Wealth OR Home Value) */}
          <path
            d={buyPath}
            fill="none"
            stroke="#0F766E"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Stress-Tested Buyer Wealth Curve (+rateStressDelta%) */}
          {mode === 'wealth' && stressActive && (
            <path
              d={stressWealthPath}
              fill="none"
              stroke="#E11D48"
              strokeWidth="2"
              strokeDasharray="5 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Gross Equity Line in Equity Mode */}
          {mode === 'equity' && (
            <path
              d={equityLinePath}
              fill="none"
              stroke="#0284C7"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Break-even Crossover Marker */}
          {breakEvenCoords && (
            <g>
              <line
                x1={breakEvenCoords.x}
                y1={pad.top}
                x2={breakEvenCoords.x}
                y2={pad.top + plotH}
                stroke="#0F766E"
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.65"
              />
              <circle
                cx={breakEvenCoords.x}
                cy={breakEvenCoords.y}
                r="5"
                fill="#FFFFFF"
                stroke="#0F766E"
                strokeWidth="2.5"
              />
              <g
                transform={`translate(${Math.min(
                  pad.left + plotW - 110,
                  Math.max(pad.left + 8, breakEvenCoords.x + 8)
                )}, ${Math.max(pad.top + 14, breakEvenCoords.y - 16)})`}
              >
                <rect
                  x="0"
                  y="-12"
                  width="108"
                  height="20"
                  rx="4"
                  fill="#0F172A"
                />
                <text
                  x="54"
                  y="2"
                  textAnchor="middle"
                  className="fill-white text-[10px] font-medium font-mono"
                >
                  Break-even Yr {breakEvenYear}
                </text>
              </g>
            </g>
          )}

          {/* Stressed Break-even Crossover Marker */}
          {stressBreakEvenCoords && stressResult.breakEvenYear !== null && (
            <g>
              <line
                x1={stressBreakEvenCoords.x}
                y1={pad.top}
                x2={stressBreakEvenCoords.x}
                y2={pad.top + plotH}
                stroke="#E11D48"
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.65"
              />
              <circle
                cx={stressBreakEvenCoords.x}
                cy={stressBreakEvenCoords.y}
                r="4.5"
                fill="#FFFFFF"
                stroke="#E11D48"
                strokeWidth="2.25"
              />
              <g
                transform={`translate(${Math.min(
                  pad.left + plotW - 118,
                  Math.max(pad.left + 8, stressBreakEvenCoords.x + 8)
                )}, ${Math.min(pad.top + plotH - 18, stressBreakEvenCoords.y + 18)})`}
              >
                <rect
                  x="0"
                  y="-12"
                  width="116"
                  height="20"
                  rx="4"
                  fill="#9F1239"
                />
                <text
                  x="58"
                  y="2"
                  textAnchor="middle"
                  className="fill-white text-[10px] font-medium font-mono"
                >
                  +{rateStressDelta.toFixed(2)}% BE Yr {stressResult.breakEvenYear}
                </text>
              </g>
            </g>
          )}

          {/* Active Scrubber Crosshair */}
          <line
            x1={activeX}
            y1={pad.top}
            x2={activeX}
            y2={pad.top + plotH}
            stroke="#64748B"
            strokeWidth="1"
          />

          <circle
            cx={activeX}
            cy={activeSecondaryY}
            r="4.5"
            fill="#FFFFFF"
            stroke={mode === 'wealth' ? '#D97706' : '#475569'}
            strokeWidth="2.25"
          />
          {mode === 'wealth' && stressActive && (
            <circle
              cx={activeX}
              cy={activeStressY}
              r="4"
              fill="#FFFFFF"
              stroke="#E11D48"
              strokeWidth="2"
            />
          )}
          <circle
            cx={activeX}
            cy={activePrimaryY}
            r="5"
            fill="#FFFFFF"
            stroke="#0F766E"
            strokeWidth="2.5"
          />
          {mode === 'equity' && (
            <circle
              cx={activeX}
              cy={activeEquityY}
              r="4.5"
              fill="#FFFFFF"
              stroke="#0284C7"
              strokeWidth="2.25"
            />
          )}
        </svg>
      </div>

      {/* Horizon Selector & Chart Legend */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          {mode === 'wealth' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
                Buyer Net Equity + Savings
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
                Renter Invested Portfolio
              </span>
              {stressActive && (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-0.5 border-t-2 border-dashed border-rose-600 inline-block"
                    aria-hidden="true"
                  />
                  Buyer Wealth (+{rateStressDelta.toFixed(2)}% APR)
                </span>
              )}
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
                Home Value
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-sky-600 inline-block" aria-hidden="true" />
                Gross Home Equity
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-3 h-0.5 border-t-2 border-dashed border-slate-600 inline-block"
                  aria-hidden="true"
                />
                Loan Balance
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500 mr-1">Pin Horizon:</span>
          {horizonOptions.map((yr) => (
            <button
              key={yr}
              type="button"
              onClick={() => onSelectYear(yr)}
              className={`px-2.5 py-1 text-xs font-mono rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedYear === yr
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {yr}Y
            </button>
          ))}
        </div>
      </div>

      {/* Secondary Break-Even Sensitivity Chart: Interest Rate Stress Test */}
      <div className="border border-slate-200 bg-slate-50/50 rounded-lg p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-slate-800">
              Interest Rate Stress Test · Break-Even Year Sensitivity
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Impact of a +1% to +2% interest rate shock on rent-vs-buy break-even and monthly P&amp;I
            </p>
          </div>
          <div className="text-xs font-mono text-slate-700 tabular-nums shrink-0">
            {stressActive ? (
              <span>
                +{rateStressDelta.toFixed(2)}% shock:{' '}
                <strong className="text-rose-700">
                  {stressResult.breakEvenYear !== null
                    ? breakEvenYear !== null
                      ? `+${Math.max(0, stressResult.breakEvenYear - breakEvenYear).toFixed(1)} yrs delay`
                      : `Yr ${stressResult.breakEvenYear}`
                    : `>${inputs.loanTermYears} yrs`}
                </strong>{' '}
                · +
                {formatCurrency(
                  stressResult.monthly.principalAndInterest - result.monthly.principalAndInterest
                )}
                /mo P&amp;I
              </span>
            ) : (
              <span className="text-slate-500">
                Base APR {inputs.interestRate.toFixed(2)}% (Stress slider at +0.00%)
              </span>
            )}
          </div>
        </div>

        <div className="space-y-2">
          {stressLadder.map((row) => {
            const pct =
              row.breakEvenYear !== null
                ? Math.min(100, Math.max(4, (row.breakEvenYear / inputs.loanTermYears) * 100))
                : 100;
            const isBase = row.delta === 0;
            const shiftYrs =
              row.breakEvenYear !== null && breakEvenYear !== null
                ? row.breakEvenYear - breakEvenYear
                : null;

            return (
              <div
                key={row.delta}
                className="grid grid-cols-[118px_1fr_110px] sm:grid-cols-[138px_1fr_135px] items-center gap-3 text-xs tabular-nums"
              >
                <div className="flex items-baseline justify-between gap-1 font-mono">
                  <span
                    className={
                      isBase
                        ? 'font-semibold text-teal-800'
                        : row.isSelectedShock
                        ? 'font-semibold text-rose-700'
                        : 'text-slate-600'
                    }
                  >
                    {isBase ? 'Base' : `+${row.delta.toFixed(2)}%`}
                  </span>
                  <span className="text-[11px] text-slate-500">{row.rate.toFixed(2)}%</span>
                </div>

                <div className="h-3.5 w-full bg-slate-200/70 rounded overflow-hidden">
                  <div
                    className={`h-full rounded transition-[width] duration-150 ${
                      isBase
                        ? 'bg-teal-700'
                        : row.isSelectedShock
                        ? 'bg-rose-600'
                        : row.breakEvenYear === null
                        ? 'bg-rose-300/80'
                        : 'bg-slate-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="text-right font-mono text-[11px]">
                  <span
                    className={
                      row.isSelectedShock
                        ? 'font-semibold text-rose-700'
                        : isBase
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-700'
                    }
                  >
                    {row.breakEvenYear !== null
                      ? `Yr ${row.breakEvenYear.toFixed(1)}`
                      : `>${inputs.loanTermYears} Yrs`}
                  </span>
                  {!isBase && shiftYrs !== null && shiftYrs > 0 && (
                    <span className="text-slate-400 ml-1">(+{shiftYrs.toFixed(1)})</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

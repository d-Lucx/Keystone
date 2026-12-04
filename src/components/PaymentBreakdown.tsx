import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalculationResult, CalculatorInputs, formatCurrency } from '../utils/mortgageMath';

interface PaymentBreakdownProps {
  inputs: CalculatorInputs;
  result: CalculationResult;
  onToggleTaxDeduction?: (enabled: boolean) => void;
}

interface BreakdownSegment {
  id: string;
  label: string;
  amount: number;
  color: string;
  note?: string;
}

interface CashflowTrendPoint {
  year: number;
  fixedPI: number;
  mortgagePITI: number;
  projectedRent: number;
}

interface CashflowTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: CashflowTrendPoint;
  }>;
  label?: string | number;
}

function CashflowTooltip({ active, payload, label }: CashflowTooltipProps) {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) {
    return null;
  }
  const point = payload[0].payload;
  const rentMinusPI = point.projectedRent - point.fixedPI;
  const rentMinusPITI = point.projectedRent - point.mortgagePITI;

  return (
    <div className="bg-slate-900 text-white rounded-lg px-3.5 py-2.5 shadow-lg border border-slate-800 text-xs space-y-1.5 min-w-[200px]">
      <div className="font-semibold text-slate-200 border-b border-slate-700/80 pb-1">
        Year {label} Monthly Cashflow
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-amber-300">
          <span className="w-2 h-2 rounded-sm bg-amber-500" aria-hidden="true" />
          Projected Rent
        </span>
        <span className="font-mono font-semibold">{formatCurrency(point.projectedRent)}/mo</span>
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-teal-300">
          <span className="w-2 h-2 rounded-sm bg-teal-500" aria-hidden="true" />
          Fixed Mortgage (P&amp;I)
        </span>
        <span className="font-mono font-semibold">{formatCurrency(point.fixedPI)}/mo</span>
      </div>
      <div className="flex items-center justify-between gap-4 tabular-nums">
        <span className="inline-flex items-center gap-1.5 text-slate-300">
          <span className="w-2 h-2 rounded-sm bg-slate-400" aria-hidden="true" />
          Total Lender (PITI + HOA)
        </span>
        <span className="font-mono font-medium">{formatCurrency(point.mortgagePITI)}/mo</span>
      </div>
      <div className="pt-1 border-t border-slate-700/80 flex items-center justify-between gap-4 text-[11px] tabular-nums">
        <span className="text-slate-400">Rent vs. Fixed P&amp;I</span>
        <span
          className={`font-mono font-semibold ${
            rentMinusPI >= 0 ? 'text-teal-300' : 'text-amber-300'
          }`}
        >
          {rentMinusPI >= 0 ? `+${formatCurrency(rentMinusPI)}` : formatCurrency(rentMinusPI)}/mo
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 text-[11px] tabular-nums">
        <span className="text-slate-400">Rent vs. PITI + HOA</span>
        <span
          className={`font-mono font-medium ${
            rentMinusPITI >= 0 ? 'text-teal-300' : 'text-amber-300'
          }`}
        >
          {rentMinusPITI >= 0 ? `+${formatCurrency(rentMinusPITI)}` : formatCurrency(rentMinusPITI)}/mo
        </span>
      </div>
    </div>
  );
}

export function PaymentBreakdown({
  inputs,
  result,
  onToggleTaxDeduction,
}: PaymentBreakdownProps) {
  const { monthly, yearly, pmiDropOffMonth } = result;
  const [crossoverTarget, setCrossoverTarget] = useState<'fixedPI' | 'piti'>('fixedPI');

  const cashflowSeries = useMemo<CashflowTrendPoint[]>(() => {
    return yearly.map((y) => ({
      year: y.year,
      fixedPI: Math.round(y.monthlyFixedPI),
      mortgagePITI: Math.round(y.monthlyMortgagePITI),
      projectedRent: Math.round(y.monthlyRentProjected),
    }));
  }, [yearly]);

  const piCrossover = useMemo(
    () => cashflowSeries.find((p) => p.projectedRent >= p.fixedPI) ?? null,
    [cashflowSeries]
  );

  const pitiCrossover = useMemo(
    () => cashflowSeries.find((p) => p.projectedRent >= p.mortgagePITI) ?? null,
    [cashflowSeries]
  );

  const activeCrossover = crossoverTarget === 'fixedPI' ? piCrossover : pitiCrossover;
  const lastCashflowPoint = cashflowSeries[cashflowSeries.length - 1];

  const segments: BreakdownSegment[] = [
    {
      id: 'principal',
      label: 'Principal (Month 1)',
      amount: monthly.month1Principal,
      color: '#0F766E', // Deep teal — retained equity
      note: 'Builds equity',
    },
    {
      id: 'interest',
      label: 'Mortgage Interest',
      amount: monthly.month1Interest,
      color: '#1E293B', // Slate 800
    },
    {
      id: 'tax',
      label: 'Property Tax',
      amount: monthly.propertyTax,
      color: '#475569', // Slate 600
      note: `${inputs.propertyTaxRate.toFixed(2)}%/yr`,
    },
    {
      id: 'insurance',
      label: 'Homeowners Insurance',
      amount: monthly.homeInsurance,
      color: '#64748B', // Slate 500
    },
    ...(monthly.pmi > 0
      ? [
          {
            id: 'pmi',
            label: 'Private Mortgage Insurance',
            amount: monthly.pmi,
            color: '#94A3B8', // Slate 400
            note: pmiDropOffMonth
              ? `Drops mo ${pmiDropOffMonth} (yr ${(pmiDropOffMonth / 12).toFixed(1)})`
              : 'Until 78% LTV',
          },
        ]
      : []),
    ...(monthly.hoa > 0
      ? [
          {
            id: 'hoa',
            label: 'HOA / Condo Dues',
            amount: monthly.hoa,
            color: '#0284C7', // Sky 600
          },
        ]
      : []),
    ...(monthly.maintenance > 0
      ? [
          {
            id: 'maintenance',
            label: 'Maintenance Reserve',
            amount: monthly.maintenance,
            color: '#CBD5E1', // Slate 300
            note: `${inputs.maintenanceRate.toFixed(1)}%/yr est.`,
          },
        ]
      : []),
  ];

  const maxMonthly = Math.max(monthly.effectiveOwnershipOutflow, monthly.totalRentOutflow, 1);
  const buyScalePct = (monthly.effectiveOwnershipOutflow / maxMonthly) * 100;
  const rentScalePct = (monthly.totalRentOutflow / maxMonthly) * 100;

  const diff = monthly.monthlyCashDifference;
  const isBuyingCheaper = diff < -1;
  const isRentingCheaper = diff > 1;

  return (
    <section
      id="payment-breakdown"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Monthly Payment Breakdown
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Month 1 lender payment ({formatCurrency(monthly.totalMortgagePayment)}/mo) plus ownership reserve vs. starting rent
          </p>
        </div>
        <div className="text-xs font-medium text-slate-600 tabular-nums">
          {isRentingCheaper ? (
            <span>
              Buying costs{' '}
              <strong className="font-mono text-slate-900">
                +{formatCurrency(diff)}/mo
              </strong>{' '}
              more upfront
            </span>
          ) : isBuyingCheaper ? (
            <span>
              Buying saves{' '}
              <strong className="font-mono text-teal-800">
                {formatCurrency(Math.abs(diff))}/mo
              </strong>{' '}
              immediately
            </span>
          ) : (
            <span>Monthly outflows are roughly equal</span>
          )}
        </div>
      </div>

      {/* Comparative Horizontal Stacked Bars */}
      <div className="space-y-4">
        {/* Buy Bar */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium text-slate-800">
              {inputs.includeTaxDeduction && monthly.estimatedMonthlyTaxSavings > 0
                ? 'Effective Monthly Ownership (After-Tax)'
                : 'Total Monthly Ownership'}
            </span>
            <span className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatCurrency(monthly.effectiveOwnershipOutflow)}/mo
            </span>
          </div>
          <div className="h-7 w-full bg-slate-100 rounded-md overflow-hidden flex items-center">
            <div
              className="h-full flex overflow-hidden rounded-md transition-[width] duration-150"
              style={{ width: `${buyScalePct}%` }}
            >
              {segments.map((seg) => {
                const segShare =
                  monthly.totalOwnershipOutflow > 0
                    ? (seg.amount / monthly.totalOwnershipOutflow) * 100
                    : 0;
                if (segShare <= 0) return null;
                return (
                  <div
                    key={seg.id}
                    title={`${seg.label}: ${formatCurrency(seg.amount)}/mo`}
                    className="h-full border-r border-white/60 last:border-r-0 transition-all duration-150"
                    style={{
                      width: `${segShare}%`,
                      backgroundColor: seg.color,
                    }}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Rent Bar */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium text-slate-800">Comparable Monthly Rent</span>
            <span className="font-mono font-semibold text-amber-700 tabular-nums">
              {formatCurrency(monthly.totalRentOutflow)}/mo
            </span>
          </div>
          <div className="h-7 w-full bg-slate-100 rounded-md overflow-hidden flex items-center">
            <div
              className="h-full flex overflow-hidden rounded-md transition-[width] duration-150"
              style={{ width: `${rentScalePct}%` }}
            >
              <div
                title={`Base Rent: ${formatCurrency(monthly.monthlyRent)}/mo`}
                className="h-full bg-amber-600"
                style={{
                  width: `${
                    monthly.totalRentOutflow > 0
                      ? (monthly.monthlyRent / monthly.totalRentOutflow) * 100
                      : 100
                  }%`,
                }}
              />
              <div
                title={`Renter Insurance: ${formatCurrency(monthly.renterInsurance)}/mo`}
                className="h-full bg-amber-300"
                style={{
                  width: `${
                    monthly.totalRentOutflow > 0
                      ? (monthly.renterInsurance / monthly.totalRentOutflow) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Itemized Ledger */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-slate-500 pb-2 border-b border-slate-100">
            Ownership Components
          </div>
          <div className="divide-y divide-slate-100">
            {segments.map((seg) => {
              const pct =
                monthly.totalOwnershipOutflow > 0
                  ? (seg.amount / monthly.totalOwnershipOutflow) * 100
                  : 0;
              return (
                <div
                  key={seg.id}
                  className="py-2 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                      aria-hidden="true"
                    />
                    <span className="text-slate-700 truncate">{seg.label}</span>
                    {seg.note && (
                      <span className="text-xs text-slate-400 whitespace-nowrap hidden sm:inline">
                        · {seg.note}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-3 shrink-0 tabular-nums">
                    <span className="text-xs text-slate-400 w-10 text-right">
                      {pct.toFixed(0)}%
                    </span>
                    <span className="font-mono font-medium text-slate-900 w-18 text-right">
                      {formatCurrency(seg.amount)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Summary Comparison Box (flat surface, hairline border, no nested shadows) */}
        <div className="border border-slate-200 bg-slate-50/60 rounded-lg p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-500">
              Cashflow &amp; Unrecoverable Cost Analysis
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-slate-600">Required Lender PITI + HOA</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(monthly.totalMortgagePayment)}/mo
              </span>
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-slate-600">Less Month 1 Equity (Principal)</span>
              <span className="font-mono font-medium text-teal-700 tabular-nums">
                -{formatCurrency(monthly.month1Principal)}/mo
              </span>
            </div>
            {inputs.includeTaxDeduction && monthly.estimatedMonthlyTaxSavings > 0 && (
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-slate-600">Less Est. Federal Tax Savings</span>
                <span className="font-mono font-medium text-teal-700 tabular-nums">
                  -{formatCurrency(monthly.estimatedMonthlyTaxSavings)}/mo
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-slate-200 flex items-baseline justify-between text-sm">
              <span className="font-medium text-slate-900">
                Net Unrecoverable Ownership Cost
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatCurrency(monthly.netUnrecoverableOwnershipCost)}/mo
              </span>
            </div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-slate-600">Rent + Renter&apos;s Insurance</span>
              <span className="font-mono font-medium text-amber-700 tabular-nums">
                {formatCurrency(monthly.totalRentOutflow)}/mo
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs text-slate-500">
            <div className="flex items-baseline justify-between">
              <span>Upfront Cash (Down Payment + Closing)</span>
              <span className="font-mono font-semibold text-slate-800 tabular-nums">
                {formatCurrency(monthly.upfrontCashRequired)}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span>
                Foregone Down Pmt Yield ({inputs.opportunityCostRate.toFixed(2)}%/yr)
              </span>
              <span className="font-mono font-medium text-amber-700 tabular-nums">
                {formatCurrency(monthly.monthlyForegoneDownPaymentReturn)}/mo
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Cashflow Trend (Recharts) */}
      <div className="pt-5 border-t border-slate-100 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Monthly Cashflow Trend
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Projected annual rent growth ({inputs.rentGrowthRate.toFixed(2)}%/yr) vs. fixed {inputs.loanTermYears}-year mortgage payment
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setCrossoverTarget('fixedPI')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                crossoverTarget === 'fixedPI'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fixed P&amp;I Crossover
            </button>
            <button
              type="button"
              onClick={() => setCrossoverTarget('piti')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                crossoverTarget === 'piti'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              PITI + HOA Crossover
            </button>
          </div>
        </div>

        {/* Crossover KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border border-slate-200 rounded-lg p-3.5 bg-slate-50/50">
          <div>
            <div className="text-xs text-slate-500">Fixed Mortgage (P&amp;I)</div>
            <div className="font-mono text-sm font-semibold text-teal-800 mt-0.5 tabular-nums">
              {formatCurrency(monthly.principalAndInterest)}/mo
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              Locked for {inputs.loanTermYears} yrs
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Rent Crosses Fixed P&amp;I</div>
            <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {piCrossover
                ? piCrossover.year === 1
                  ? 'Year 1'
                  : `Year ${piCrossover.year}`
                : `>${inputs.loanTermYears} Yrs`}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {piCrossover
                ? piCrossover.year === 1
                  ? 'Rent starts above P&I'
                  : `${formatCurrency(piCrossover.projectedRent)}/mo rent`
                : 'Fixed P&I remains higher'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Rent Crosses PITI + HOA</div>
            <div className="font-mono text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
              {pitiCrossover
                ? pitiCrossover.year === 1
                  ? 'Year 1'
                  : `Year ${pitiCrossover.year}`
                : `>${inputs.loanTermYears} Yrs`}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {pitiCrossover
                ? `${formatCurrency(pitiCrossover.projectedRent)}/mo vs ${formatCurrency(pitiCrossover.mortgagePITI)}`
                : 'Incl. rising tax & ins.'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Year {inputs.loanTermYears} Projected Rent</div>
            <div className="font-mono text-sm font-semibold text-amber-700 mt-0.5 tabular-nums">
              {lastCashflowPoint ? `${formatCurrency(lastCashflowPoint.projectedRent)}/mo` : '—'}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              vs. {formatCurrency(monthly.principalAndInterest)}/mo P&amp;I
            </div>
          </div>
        </div>

        {/* Recharts LineChart */}
        <div className="w-full h-[270px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={cashflowSeries}
              margin={{ top: 14, right: 16, left: 4, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="year"
                tickFormatter={(val: number) => `Yr ${val}`}
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={{ stroke: '#CBD5E1' }}
                minTickGap={24}
              />
              <YAxis
                tickFormatter={(val: number) => formatCurrency(val, true)}
                tick={{ fontSize: 11, fill: '#64748B', fontFamily: 'IBM Plex Mono, monospace' }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip content={<CashflowTooltip />} />

              {activeCrossover && (
                <ReferenceLine
                  x={activeCrossover.year}
                  stroke="#0F766E"
                  strokeDasharray="3 3"
                  strokeOpacity={0.6}
                  label={{
                    value: `Crossover Yr ${activeCrossover.year}`,
                    position: 'insideTopRight',
                    fill: '#0F766E',
                    fontSize: 11,
                    fontFamily: 'IBM Plex Mono, monospace',
                  }}
                />
              )}

              <Line
                type="monotone"
                dataKey="mortgagePITI"
                name="Total Lender (PITI + HOA)"
                stroke="#64748B"
                strokeWidth={1.75}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, fill: '#FFFFFF', stroke: '#64748B', strokeWidth: 2 }}
              />
              <Line
                type="monotone"
                dataKey="fixedPI"
                name="Fixed Mortgage (P&I)"
                stroke="#0F766E"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#0F766E', strokeWidth: 2.5 }}
              />
              <Line
                type="monotone"
                dataKey="projectedRent"
                name="Projected Monthly Rent"
                stroke="#D97706"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4.5, fill: '#FFFFFF', stroke: '#D97706', strokeWidth: 2.5 }}
              />

              {activeCrossover && (
                <ReferenceDot
                  x={activeCrossover.year}
                  y={activeCrossover.projectedRent}
                  r={5}
                  fill="#FFFFFF"
                  stroke="#0F766E"
                  strokeWidth={2.5}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
              Projected Monthly Rent
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-700 inline-block" aria-hidden="true" />
              Fixed Mortgage (P&amp;I)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="w-3 h-0.5 border-t-2 border-dashed border-slate-500 inline-block"
                aria-hidden="true"
              />
              Total Lender (PITI + HOA)
            </span>
          </div>
          <span className="text-[11px] text-slate-400">
            Hover chart to inspect exact annual rent vs. mortgage spread
          </span>
        </div>
      </div>

      {/* Federal Tax Deduction Analysis */}
      <div className="pt-5 border-t border-slate-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tax Deduction Analysis
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Year 1 federal estimate ({inputs.filingStatus === 'married' ? 'Married Jointly' : 'Single'} · {inputs.marginalTaxRate}% bracket · $750k loan &amp; $10k SALT caps)
            </p>
          </div>
          {onToggleTaxDeduction && (
            <button
              type="button"
              onClick={() => onToggleTaxDeduction(!inputs.includeTaxDeduction)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                inputs.includeTaxDeduction
                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {inputs.includeTaxDeduction ? 'Applied to Model' : 'Preview Only · Apply to Model'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50/40">
          <div>
            <div className="text-xs text-slate-500">Itemized Housing Total</div>
            <div className="font-mono text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {formatCurrency(monthly.annualHousingItemized)}/yr
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Int {formatCurrency(monthly.annualDeductibleInterest, true)} + Tax{' '}
              {formatCurrency(monthly.annualDeductiblePropertyTax, true)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Above Standard Deduction</div>
            <div className="font-mono text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {formatCurrency(monthly.annualIncrementalDeduction)}/yr
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Threshold: {formatCurrency(monthly.standardDeductionBaseline)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Est. Federal Tax Savings</div>
            <div
              className={`font-mono text-base font-semibold mt-1 tabular-nums ${
                monthly.estimatedMonthlyTaxSavings > 0 ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              {monthly.estimatedMonthlyTaxSavings > 0
                ? `-${formatCurrency(monthly.estimatedMonthlyTaxSavings)}/mo`
                : '$0/mo'}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              {monthly.estimatedAnnualTaxSavings > 0
                ? `${formatCurrency(monthly.estimatedAnnualTaxSavings)}/yr at ${inputs.marginalTaxRate}%`
                : 'Standard deduction is higher'}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">After-Tax Ownership Outflow</div>
            <div className="font-mono text-base font-semibold text-slate-900 mt-1 tabular-nums">
              {formatCurrency(monthly.afterTaxOwnershipOutflow)}/mo
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              vs. {formatCurrency(monthly.totalOwnershipOutflow)}/mo pre-tax
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

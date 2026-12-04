import React from 'react';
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

export function PaymentBreakdown({
  inputs,
  result,
  onToggleTaxDeduction,
}: PaymentBreakdownProps) {
  const { monthly, pmiDropOffMonth } = result;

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

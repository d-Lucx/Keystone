import React, { useState } from 'react';
import { CalculationResult, formatCurrency } from '../utils/mortgageMath';

interface AmortizationScheduleProps {
  result: CalculationResult;
  selectedYear: number;
  onSelectYear: (year: number) => void;
}

export function AmortizationSchedule({
  result,
  selectedYear,
  onSelectYear,
}: AmortizationScheduleProps) {
  const [filterMode, setFilterMode] = useState<'milestones' | 'all'>('milestones');

  const rows =
    filterMode === 'milestones'
      ? result.yearly.filter(
          (r) => r.year === 1 || r.year % 5 === 0 || r.year === result.yearly.length || r.year === selectedYear
        )
      : result.yearly;

  return (
    <section
      id="amortization-schedule"
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Year-by-Year Amortization &amp; Equity Schedule
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Click any row to inspect that horizon on the projection chart · Total interest paid:{' '}
            <span className="font-mono text-slate-700">
              {formatCurrency(result.totalInterestOverLoan)}
            </span>
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setFilterMode('milestones')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterMode === 'milestones'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            5-Year Milestones
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filterMode === 'all'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All {result.yearly.length} Years
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
        <table className="w-full text-left border-collapse min-w-[740px]">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
              <th className="py-2.5 pr-3">Year</th>
              <th className="py-2.5 px-3 text-right">Home Value</th>
              <th className="py-2.5 px-3 text-right">Loan Balance</th>
              <th className="py-2.5 px-3 text-right">Principal / Yr</th>
              <th className="py-2.5 px-3 text-right">Interest / Yr</th>
              <th className="py-2.5 px-3 text-right">Buyer Wealth</th>
              <th className="py-2.5 px-3 text-right">Renter Portfolio</th>
              <th className="py-2.5 pl-3 text-right">Net Advantage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.map((row) => {
              const isSelected = row.year === selectedYear;
              const buyLeads = row.netBuyAdvantage >= 0;
              return (
                <tr
                  key={row.year}
                  onClick={() => onSelectYear(row.year)}
                  className={`h-10 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-teal-50/70 text-slate-900 font-medium'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <td className="py-2 pr-3 font-mono text-xs tabular-nums whitespace-nowrap">
                    Year {row.year}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums">
                    {formatCurrency(row.homeValue)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums">
                    {formatCurrency(row.loanBalance)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-teal-700">
                    {formatCurrency(row.annualPrincipalPaid)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-slate-500">
                    {formatCurrency(row.annualInterestPaid)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums font-medium text-slate-900">
                    {formatCurrency(row.buyerTotalWealth)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs tabular-nums text-amber-700">
                    {formatCurrency(row.renterPortfolio)}
                  </td>
                  <td
                    className={`py-2 pl-3 text-right font-mono text-xs tabular-nums font-semibold whitespace-nowrap ${
                      buyLeads ? 'text-teal-700' : 'text-amber-700'
                    }`}
                  >
                    {buyLeads ? 'Buy +' : 'Rent +'}
                    {formatCurrency(Math.abs(row.netBuyAdvantage))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

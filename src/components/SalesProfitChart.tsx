import React from 'react';
import type { DailySeriesPoint } from '../utils/calculations';
import { formatCurrency } from '../utils/calculations';

interface SalesProfitChartProps {
  data: DailySeriesPoint[];
  currencySymbol: string;
}

export const SalesProfitChart: React.FC<SalesProfitChartProps> = ({ data, currencySymbol }) => {
  const maxVal = Math.max(
    100,
    ...data.map((d) => Math.max(d.sales, d.expenses, Math.abs(d.profit)))
  );

  const hasAnyData = data.some((d) => d.sales > 0 || d.expenses > 0);

  if (!hasAnyData) {
    return (
      <div className="h-56 flex items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-emerald-950 text-sm text-slate-500 dark:text-slate-400">
        No sales or expense records for this timeframe yet. Complete an order or add an expense to see the chart.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#14532d] dark:bg-emerald-500 inline-block" />
          Sales
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" />
          Expenses
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-emerald-300 dark:bg-emerald-700 inline-block" />
          Net Profit
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <div className="min-w-[460px]">
          <svg
            viewBox={`0 0 ${data.length * 80} 200`}
            className="w-full h-52"
            role="img"
            aria-label="Daily sales, expenses, and net profit bar chart"
          >
            {/* Horizontal guide lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = 160 - ratio * 135;
              return (
                <line
                  key={ratio}
                  x1="0"
                  y1={y}
                  x2={data.length * 80}
                  y2={y}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-emerald-950"
                  strokeWidth="1"
                />
              );
            })}

            {data.map((point, idx) => {
              const groupX = idx * 80 + 14;
              const salesH = Math.max(point.sales > 0 ? 4 : 0, (point.sales / maxVal) * 135);
              const expH = Math.max(point.expenses > 0 ? 4 : 0, (point.expenses / maxVal) * 135);
              const profitPos = Math.max(0, point.profit);
              const profitH = Math.max(profitPos > 0 ? 4 : 0, (profitPos / maxVal) * 135);

              return (
                <g key={point.dateKey}>
                  {/* Sales bar */}
                  <rect
                    x={groupX}
                    y={160 - salesH}
                    width="14"
                    height={salesH}
                    rx="3"
                    className="fill-[#14532d] dark:fill-emerald-500"
                  >
                    <title>{`${point.label} Sales: ${formatCurrency(point.sales, currencySymbol)}`}</title>
                  </rect>
                  {/* Expenses bar */}
                  <rect
                    x={groupX + 18}
                    y={160 - expH}
                    width="14"
                    height={expH}
                    rx="3"
                    className="fill-amber-500"
                  >
                    <title>{`${point.label} Expenses: ${formatCurrency(point.expenses, currencySymbol)}`}</title>
                  </rect>
                  {/* Net Profit bar */}
                  <rect
                    x={groupX + 36}
                    y={160 - profitH}
                    width="14"
                    height={profitH}
                    rx="3"
                    className={
                      point.profit < 0
                        ? 'fill-red-500'
                        : 'fill-emerald-300 dark:fill-emerald-700'
                    }
                  >
                    <title>{`${point.label} Profit: ${formatCurrency(point.profit, currencySymbol)}`}</title>
                  </rect>

                  {/* X-axis label */}
                  <text
                    x={groupX + 25}
                    y="184"
                    textAnchor="middle"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px]"
                  >
                    {point.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
};

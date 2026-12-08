import React, { useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import type {
  AppSettings,
  CookingRecord,
  Expense,
  LeftoverRecord,
  Order,
  ReportPeriod,
  StockItem,
} from '../types';
import {
  aggregateItemSales,
  buildDailySeries,
  calculateFinancialSummary,
  formatCurrency,
  isDateKeyInPeriod,
} from '../utils/calculations';
import { SalesProfitChart } from './SalesProfitChart';

interface ReportsViewProps {
  orders: Order[];
  expenses: Expense[];
  cookingRecords: CookingRecord[];
  stock: StockItem[];
  leftovers: LeftoverRecord[];
  settings: AppSettings;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  orders,
  expenses,
  cookingRecords,
  stock,
  leftovers,
  settings,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('daily');

  const summary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, period),
    [orders, expenses, cookingRecords, leftovers, period]
  );

  const dailySummary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, 'daily'),
    [orders, expenses, cookingRecords, leftovers]
  );
  const weeklySummary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, 'weekly'),
    [orders, expenses, cookingRecords, leftovers]
  );
  const monthlySummary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, 'monthly'),
    [orders, expenses, cookingRecords, leftovers]
  );

  const itemSales = useMemo(
    () => aggregateItemSales(orders, period),
    [orders, period]
  );

  const seriesDays = period === 'monthly' ? 14 : 7;
  const chartSeries = useMemo(
    () => buildDailySeries(orders, expenses, seriesDays),
    [orders, expenses, seriesDays]
  );

  const periodCooking = useMemo(
    () => cookingRecords.filter((c) => isDateKeyInPeriod(c.dateKey, period)),
    [cookingRecords, period]
  );

  const periodLeftovers = useMemo(
    () => leftovers.filter((l) => isDateKeyInPeriod(l.dateKey, period)),
    [leftovers, period]
  );

  const totalStockValue = useMemo(
    () =>
      stock.reduce(
        (sum, s) => sum + Math.max(0, s.quantity) * (s.costPerUnit || 0),
        0
      ),
    [stock]
  );

  const maxItemRev = Math.max(1, ...itemSales.map((i) => i.revenue));

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-[#131d18] p-1 border border-slate-200 dark:border-emerald-950">
          {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-semibold capitalize transition-colors cursor-pointer ${
                period === p
                  ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {p} Report
            </button>
          ))}
        </div>
      </div>

      {/* Profit Accuracy Disclosure */}
      <div
        className={`rounded-xl border p-4 flex items-start gap-3 text-sm ${
          summary.profitStatus === 'calculated'
            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200'
            : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
        }`}
      >
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">
            {summary.profitStatus === 'calculated'
              ? 'Calculated Profit (Complete Cost Data)'
              : 'Estimated Profit (Some Costs Missing)'}
          </div>
          {summary.missingCostReasons.length > 0 ? (
            <ul className="mt-1 list-disc list-inside text-xs space-y-0.5">
              {summary.missingCostReasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-0.5 text-xs">
              Figures are calculated directly from completed orders, recorded expenses, and cooking batch costs.
            </p>
          )}
        </div>
      </div>

      {/* Daily / Weekly / Monthly Comparison Table */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Sales, Expenses &amp; Profit Summary
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm tabular-nums">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0d1612] border-b border-slate-200 dark:border-emerald-950 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Timeframe</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Total Sales</th>
                <th className="py-3 px-4 text-right">Expenses</th>
                <th className="py-3 px-4 text-right">Cooking Cost</th>
                <th className="py-3 px-4 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60">
              {[
                { label: 'Today (Daily)', data: dailySummary },
                { label: 'Last 7 Days (Weekly)', data: weeklySummary },
                { label: 'This Month (Monthly)', data: monthlySummary },
              ].map((row) => (
                <tr key={row.label}>
                  <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                    {row.label}
                  </td>
                  <td className="py-3 px-4 text-right">{row.data.completedOrdersCount}</td>
                  <td className="py-3 px-4 text-right font-semibold text-[#14532d] dark:text-emerald-400">
                    {formatCurrency(row.data.totalSales, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right text-amber-700 dark:text-amber-400">
                    {formatCurrency(row.data.totalExpenses, settings.currencySymbol)}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-300">
                    {formatCurrency(row.data.totalCookingCost, settings.currencySymbol)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right font-bold ${
                      row.data.netProfit < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    {formatCurrency(row.data.netProfit, settings.currencySymbol)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Chart */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          {seriesDays}-Day Sales vs Expenses &amp; Net Profit
        </h3>
        <SalesProfitChart data={chartSeries} currencySymbol={settings.currencySymbol} />
      </div>

      {/* Item-wise Sales & Best-selling Menu Items */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Best-Selling Menu Items ({period})
          </h3>
          {itemSales.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No completed item sales for this period.
            </div>
          ) : (
            <div className="space-y-3">
              {itemSales.map((item) => {
                const widthPct = Math.max(4, Math.round((item.revenue / maxItemRev) * 100));
                return (
                  <div key={item.name} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {item.name} ({item.quantitySold} sold)
                      </span>
                      <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
                        {formatCurrency(item.revenue, settings.currencySymbol)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-[#0b120f] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#14532d] dark:bg-emerald-500"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Cooking Cost Report */}
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Cooking Cost Report ({period})
            </h3>
            <span className="text-sm font-bold text-[#14532d] dark:text-emerald-400 tabular-nums">
              {formatCurrency(summary.totalCookingCost, settings.currencySymbol)}
            </span>
          </div>
          {periodCooking.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No confirmed cooking batches for this period.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
              {periodCooking.map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">
                      {rec.dishName} · {rec.batchQuantity} {rec.batchUnitLabel}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {rec.dateKey} {rec.hasMissingCosts ? '· Partial cost' : ''}
                    </div>
                  </div>
                  <div className="font-semibold tabular-nums">
                    {formatCurrency(rec.totalBatchCost, settings.currencySymbol)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Stock Report & Leftover Report */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Stock Valuation Report
            </h3>
            <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
              Est. Value: {formatCurrency(totalStockValue, settings.currencySymbol)}
            </span>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
            {stock.map((s) => (
              <div key={s.id} className="py-2 flex items-center justify-between">
                <span className="text-slate-800 dark:text-slate-200">{s.name}</span>
                <span className="tabular-nums font-medium text-slate-900 dark:text-white">
                  {s.quantity} {s.unit}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Leftover Report ({period})
            </h3>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              {summary.totalLeftoversPlates} plates · {summary.totalLeftoversKg} kg
            </span>
          </div>
          {periodLeftovers.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No leftovers logged for this period.
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
              {periodLeftovers.map((l) => (
                <div key={l.id} className="py-2 flex items-center justify-between">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{l.itemName}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{l.dateKey}</div>
                  </div>
                  <div className="tabular-nums font-semibold">
                    {l.quantity} {l.unit}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

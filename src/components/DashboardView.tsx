import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChefHat,
  Plus,
  Receipt,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import type {
  AppSettings,
  CookingRecord,
  Expense,
  LeftoverRecord,
  NavTab,
  Order,
  ReportPeriod,
  StockItem,
} from '../types';
import {
  buildDailySeries,
  calculateFinancialSummary,
  formatCurrency,
  formatDateTime,
} from '../utils/calculations';
import { SalesProfitChart } from './SalesProfitChart';

interface DashboardViewProps {
  orders: Order[];
  expenses: Expense[];
  cookingRecords: CookingRecord[];
  leftovers: LeftoverRecord[];
  stock: StockItem[];
  settings: AppSettings;
  onNavigate: (tab: NavTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  expenses,
  cookingRecords,
  leftovers,
  stock,
  settings,
  onNavigate,
}) => {
  const [summaryPeriod, setSummaryPeriod] = useState<ReportPeriod>('daily');

  const todaySummary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, 'daily'),
    [orders, expenses, cookingRecords, leftovers]
  );

  const periodSummary = useMemo(
    () => calculateFinancialSummary(orders, expenses, cookingRecords, leftovers, summaryPeriod),
    [orders, expenses, cookingRecords, leftovers, summaryPeriod]
  );

  const chartData = useMemo(
    () => buildDailySeries(orders, expenses, 7),
    [orders, expenses]
  );

  const lowStockItems = useMemo(
    () => stock.filter((s) => s.quantity <= s.minThreshold),
    [stock]
  );

  const recentOrders = useMemo(() => orders.slice(0, 5), [orders]);

  const leftoverText =
    todaySummary.totalLeftoversPlates > 0 || todaySummary.totalLeftoversKg > 0
      ? `${todaySummary.totalLeftoversPlates} plates · ${todaySummary.totalLeftoversKg} kg`
      : '0 logged';

  return (
    <div className="space-y-6">
      {/* Brand Welcome & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {settings.businessName} Operations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {settings.tagline} · {settings.address}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#14532d] text-white text-sm font-semibold hover:bg-[#166534] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>New Order</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Wallet className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cooking')}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ChefHat className="w-4 h-4" />
            <span>Daily Cooking</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('leftovers')}
            className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <UtensilsCrossed className="w-4 h-4" />
            <span>Log Leftover</span>
          </button>
        </div>
      </div>

      {/* Today's Real-Time Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Sales
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#14532d] dark:text-emerald-400 tabular-nums">
            {formatCurrency(todaySummary.totalSales, settings.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            From completed orders
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Orders Today
          </div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {todaySummary.completedOrdersCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todaySummary.cancelledOrdersCount} cancelled
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Expenses
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            {formatCurrency(todaySummary.totalExpenses, settings.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Recorded daily outlays
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Net Profit
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              todaySummary.netProfit < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatCurrency(todaySummary.netProfit, settings.currencySymbol)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todaySummary.profitStatus === 'calculated' ? 'Calculated' : 'Estimated'}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Leftover Food
          </div>
          <div className="mt-1.5 text-xl font-bold text-slate-900 dark:text-white tabular-nums">
            {leftoverText}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Cooked food tracker
          </div>
        </div>
      </div>

      {/* Period Summary + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
              <span>7-Day Sales &amp; Profit Trend</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-semibold text-[#14532d] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Full Reports
            </button>
          </div>
          <SalesProfitChart data={chartData} currencySymbol={settings.currencySymbol} />
        </div>

        <div className="lg:col-span-4 rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Period Summary
            </h3>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0b120f] p-0.5">
              {(['daily', 'weekly', 'monthly'] as ReportPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSummaryPeriod(p)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                    summaryPeriod === p
                      ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-1 text-sm tabular-nums">
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-emerald-950/60">
              <span className="text-slate-600 dark:text-slate-300">Sales Revenue</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatCurrency(periodSummary.totalSales, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-emerald-950/60">
              <span className="text-slate-600 dark:text-slate-300">Completed Orders</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {periodSummary.completedOrdersCount}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-emerald-950/60">
              <span className="text-slate-600 dark:text-slate-300">Recorded Expenses</span>
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                {formatCurrency(periodSummary.totalExpenses, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100 dark:border-emerald-950/60">
              <span className="text-slate-600 dark:text-slate-300">Kitchen Cooking Cost</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {formatCurrency(periodSummary.totalCookingCost, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-base font-bold">
              <span className="text-slate-900 dark:text-white">Net Profit</span>
              <span
                className={
                  periodSummary.netProfit < 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-[#14532d] dark:text-emerald-400'
                }
              >
                {formatCurrency(periodSummary.netProfit, settings.currencySymbol)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom: Recent Orders & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
              <span>Recent Orders</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="text-xs font-semibold text-[#14532d] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No orders placed yet. Click &ldquo;New Order&rdquo; to start taking orders.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
              {recentOrders.map((ord) => (
                <div key={ord.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {ord.orderNumber} · <span className="capitalize">{ord.orderType}</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {formatDateTime(ord.createdAt)}
                      {ord.customerName ? ` · ${ord.customerName}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {formatCurrency(ord.total, settings.currencySymbol)}
                    </div>
                    <div
                      className={`text-xs capitalize ${
                        ord.status === 'completed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {ord.status}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950 flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Low-Stock Alerts ({lowStockItems.length})</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-[#14532d] dark:text-emerald-400 hover:underline cursor-pointer"
            >
              Manage Stock
            </button>
          </div>
          {lowStockItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              All inventory items are above their alert thresholds.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
              {lowStockItems.slice(0, 5).map((item) => (
                <div key={item.id} className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Threshold: {item.minThreshold} {item.unit}
                    </div>
                  </div>
                  <div className="text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    {item.quantity} {item.unit}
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

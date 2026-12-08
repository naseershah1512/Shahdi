import React, { useMemo, useState } from 'react';
import { Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import type { AppSettings, Expense, ReportPeriod } from '../types';
import { formatCurrency, getLocalDateKey, isDateKeyInPeriod } from '../utils/calculations';
import { ConfirmDialog } from './ConfirmDialog';

interface ExpensesViewProps {
  expenses: Expense[];
  settings: AppSettings;
  onSaveExpense: (expense: Expense) => Promise<void>;
  onDeleteExpense: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const CATEGORIES = ['Ingredients', 'Gas / Fuel', 'Utilities', 'Staff / Wages', 'Packaging', 'Rent', 'Maintenance', 'Other'];

export const ExpensesView: React.FC<ExpensesViewProps> = ({
  expenses,
  settings,
  onSaveExpense,
  onDeleteExpense,
  onNotify,
}) => {
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Ingredients');
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [periodFilter, setPeriodFilter] = useState<ReportPeriod | 'all'>('daily');

  // Edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDesc, setEditDesc] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCat, setEditCat] = useState('');
  const [editDate, setEditDate] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);

  const totals = useMemo(() => {
    const sumFor = (p: ReportPeriod) =>
      expenses
        .filter((e) => isDateKeyInPeriod(e.dateKey, p))
        .reduce((s, e) => s + e.amount, 0);
    return {
      daily: sumFor('daily'),
      weekly: sumFor('weekly'),
      monthly: sumFor('monthly'),
    };
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    if (periodFilter === 'all') return expenses;
    return expenses.filter((e) => isDateKeyInPeriod(e.dateKey, periodFilter));
  }, [expenses, periodFilter]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = description.trim();
    const numAmount = Number(amount);

    if (!trimmed) {
      onNotify('error', 'Please enter an expense description.');
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      onNotify('error', 'Please enter an amount greater than zero.');
      return;
    }

    const now = new Date().toISOString();
    const entry: Expense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      description: trimmed,
      amount: Math.round(numAmount * 100) / 100,
      category,
      dateKey: dateKey || getLocalDateKey(),
      createdAt: now,
      updatedAt: now,
    };

    await onSaveExpense(entry);
    setDescription('');
    setAmount('');
    onNotify('success', `Expense recorded: ${trimmed} (${formatCurrency(entry.amount, settings.currencySymbol)}).`);
  };

  const startEdit = (exp: Expense) => {
    setEditingId(exp.id);
    setEditDesc(exp.description);
    setEditAmount(String(exp.amount));
    setEditCat(exp.category);
    setEditDate(exp.dateKey);
  };

  const saveEdit = async (exp: Expense) => {
    const trimmed = editDesc.trim();
    const numAmount = Number(editAmount);
    if (!trimmed || !Number.isFinite(numAmount) || numAmount <= 0) {
      onNotify('error', 'Enter a valid description and positive amount.');
      return;
    }

    await onSaveExpense({
      ...exp,
      description: trimmed,
      amount: Math.round(numAmount * 100) / 100,
      category: editCat,
      dateKey: editDate || exp.dateKey,
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    onNotify('success', 'Expense updated.');
  };

  return (
    <div className="space-y-6">
      {/* Daily, Weekly, Monthly Expense Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Expenses
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
            {formatCurrency(totals.daily, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Last 7 Days Expenses
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totals.weekly, settings.currencySymbol)}
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            This Month Expenses
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totals.monthly, settings.currencySymbol)}
          </div>
        </div>
      </div>

      {/* Add Expense Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          Add Expense Entry
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-4">
            <label htmlFor="expense-desc-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Description
            </label>
            <input
              id="expense-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., Gas Cylinder / Daily Coal / Naan"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="expense-amount-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Amount ({settings.currencySymbol})
            </label>
            <input
              id="expense-amount-input"
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="expense-category-select" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="expense-category-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="expense-date-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date
            </label>
            <input
              id="expense-date-input"
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </form>

      {/* Expense List */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Expense Entries ({filteredExpenses.length})
          </h3>
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0b120f] p-0.5">
            {(['daily', 'weekly', 'monthly', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriodFilter(p)}
                className={`px-3 py-1 rounded-md text-xs font-medium capitalize cursor-pointer ${
                  periodFilter === p
                    ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {p === 'daily' ? 'Today' : p}
              </button>
            ))}
          </div>
        </div>

        {filteredExpenses.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No expense entries found for this timeframe.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
            {filteredExpenses.map((exp) => {
              const isEditing = editingId === exp.id;
              return (
                <div
                  key={exp.id}
                  className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input
                        type="text"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        aria-label="Edit expense description"
                        className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm"
                      />
                      <input
                        type="number"
                        min="1"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        aria-label="Edit expense amount"
                        className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums"
                      />
                      <select
                        value={editCat}
                        onChange={(e) => setEditCat(e.target.value)}
                        aria-label="Edit expense category"
                        className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-sm"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        aria-label="Edit expense date"
                        className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-sm"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {exp.description}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {exp.category} · {exp.dateKey}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 shrink-0">
                    {!isEditing && (
                      <div className="text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                        {formatCurrency(exp.amount, settings.currencySymbol)}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveEdit(exp)}
                          aria-label="Save expense"
                          className="min-h-[38px] px-3 rounded-lg bg-[#14532d] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel edit"
                          className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-xs cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(exp)}
                          aria-label={`Edit expense ${exp.description}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-emerald-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(exp)}
                          aria-label={`Delete expense ${exp.description}`}
                          className="min-h-[38px] min-w-[38px] rounded-lg border border-red-200 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete expense?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.description}" (${formatCurrency(deleteTarget.amount, settings.currencySymbol)})?`
            : ''
        }
        confirmLabel="Delete Expense"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await onDeleteExpense(target.id);
          onNotify('success', 'Expense deleted.');
        }}
      />
    </div>
  );
};

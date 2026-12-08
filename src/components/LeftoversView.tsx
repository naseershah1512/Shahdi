import React, { useMemo, useState } from 'react';
import { Plus, Trash2, UtensilsCrossed } from 'lucide-react';
import type { LeftoverRecord, LeftoverUnit } from '../types';
import { getLocalDateKey } from '../utils/calculations';
import { ConfirmDialog } from './ConfirmDialog';

interface LeftoversViewProps {
  leftovers: LeftoverRecord[];
  onSaveLeftover: (record: LeftoverRecord) => Promise<void>;
  onDeleteLeftover: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const LeftoversView: React.FC<LeftoversViewProps> = ({
  leftovers,
  onSaveLeftover,
  onDeleteLeftover,
  onNotify,
}) => {
  const [itemName, setItemName] = useState('Chicken Biryani');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState<LeftoverUnit>('plates');
  const [dateKey, setDateKey] = useState(() => getLocalDateKey());
  const [notes, setNotes] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<LeftoverRecord | null>(null);

  const todayKey = getLocalDateKey();

  const todayTotals = useMemo(() => {
    const todayRows = leftovers.filter((l) => l.dateKey === todayKey);
    return {
      plates: todayRows.filter((l) => l.unit === 'plates').reduce((s, l) => s + l.quantity, 0),
      kg: todayRows.filter((l) => l.unit === 'kg').reduce((s, l) => s + l.quantity, 0),
      pieces: todayRows.filter((l) => l.unit === 'pieces').reduce((s, l) => s + l.quantity, 0),
    };
  }, [leftovers, todayKey]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = itemName.trim();
    const qty = Number(quantity);
    if (!trimmed) {
      onNotify('error', 'Please enter the cooked food item name.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify('error', 'Please enter a valid leftover quantity.');
      return;
    }

    const record: LeftoverRecord = {
      id: `left_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      itemName: trimmed,
      quantity: Math.round(qty * 100) / 100,
      unit,
      dateKey: dateKey || todayKey,
      notes: notes.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    await onSaveLeftover(record);
    setQuantity('');
    setNotes('');
    onNotify('success', `Logged ${record.quantity} ${record.unit} leftover ${trimmed}.`);
  };

  return (
    <div className="space-y-6">
      {/* Today's Totals */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Leftover Plates
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {todayTotals.plates} plates
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Leftover Weight
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {todayTotals.kg} kg
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Today&apos;s Leftover Pieces
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {todayTotals.pieces} pcs
          </div>
        </div>
      </div>

      {/* Add Leftover Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <UtensilsCrossed className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
            <span>Record Leftover Cooked Food</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tracked separately from raw inventory so kitchen stock remains accurate.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="leftover-item-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Cooked Item
            </label>
            <input
              id="leftover-item-input"
              list="leftover-suggestions"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
            <datalist id="leftover-suggestions">
              <option value="Chicken Biryani" />
              <option value="Shami Kabab" />
              <option value="Extra Rice" />
              <option value="Raita" />
              <option value="Salad" />
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="leftover-qty-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Quantity
            </label>
            <input
              id="leftover-qty-input"
              type="number"
              min="0.1"
              step="0.1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 5"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="leftover-unit-select" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Unit
            </label>
            <select
              id="leftover-unit-select"
              value={unit}
              onChange={(e) => setUnit(e.target.value as LeftoverUnit)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            >
              <option value="plates">plates</option>
              <option value="kg">kg</option>
              <option value="pieces">pieces</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="leftover-date-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Date
            </label>
            <input
              id="leftover-date-input"
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="sm:col-span-3">
            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Leftover</span>
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="leftover-notes-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            Notes (Optional — e.g., Stored in chiller / Staff meal)
          </label>
          <input
            id="leftover-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes"
            className="w-full min-h-[42px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
          />
        </div>
      </form>

      {/* History */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Leftover History ({leftovers.length})
          </h3>
        </div>

        {leftovers.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No leftover food records yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
            {leftovers.map((rec) => (
              <div
                key={rec.id}
                className="p-4 sm:px-5 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {rec.itemName} ·{' '}
                    <span className="text-[#14532d] dark:text-emerald-400 tabular-nums">
                      {rec.quantity} {rec.unit}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Date: {rec.dateKey}
                    {rec.notes ? ` · ${rec.notes}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(rec)}
                  aria-label={`Delete leftover ${rec.itemName} from ${rec.dateKey}`}
                  className="min-h-[40px] min-w-[40px] rounded-lg border border-red-200 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete leftover record?"
        message={
          deleteTarget
            ? `Remove ${deleteTarget.quantity} ${deleteTarget.unit} of ${deleteTarget.itemName} (${deleteTarget.dateKey})?`
            : ''
        }
        confirmLabel="Delete Record"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await onDeleteLeftover(target.id);
          onNotify('success', 'Leftover record deleted.');
        }}
      />
    </div>
  );
};

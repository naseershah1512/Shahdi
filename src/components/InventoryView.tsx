import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit2,
  PackagePlus,
  Plus,
  ShoppingCart,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type { AppSettings, StockItem, StockPurchase, StockUnit } from '../types';
import { formatCurrency, formatDateTime } from '../utils/calculations';
import { ConfirmDialog } from './ConfirmDialog';

interface InventoryViewProps {
  stock: StockItem[];
  purchases: StockPurchase[];
  settings: AppSettings;
  onSaveStockItem: (item: StockItem) => Promise<void>;
  onDeleteStockItem: (id: string) => Promise<void>;
  onRecordPurchase: (params: {
    stockId: string;
    purchaseQty: number;
    totalCost: number;
    supplier?: string;
    alsoRecordExpense: boolean;
  }) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const UNITS: StockUnit[] = ['kg', 'grams', 'litres', 'ml', 'pieces'];

export const InventoryView: React.FC<InventoryViewProps> = ({
  stock,
  purchases,
  settings,
  onSaveStockItem,
  onDeleteStockItem,
  onRecordPurchase,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'levels' | 'history'>('levels');
  const [showLowOnly, setShowLowOnly] = useState(false);

  // Add custom stock item
  const [newName, setNewName] = useState('');
  const [newQty, setNewQty] = useState('0');
  const [newUnit, setNewUnit] = useState<StockUnit>('kg');
  const [newThreshold, setNewThreshold] = useState('2');
  const [newCost, setNewCost] = useState('0');

  // Inline edit
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editUnit, setEditUnit] = useState<StockUnit>('kg');
  const [editThreshold, setEditThreshold] = useState('');
  const [editCost, setEditCost] = useState('');

  // Purchase modal
  const [purchaseTarget, setPurchaseTarget] = useState<StockItem | null>(null);
  const [purchaseQty, setPurchaseQty] = useState('');
  const [purchaseCost, setPurchaseCost] = useState('');
  const [purchaseSupplier, setPurchaseSupplier] = useState('');
  const [alsoLogExpense, setAlsoLogExpense] = useState(true);
  const [savingPurchase, setSavingPurchase] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<StockItem | null>(null);

  const lowStockItems = useMemo(
    () => stock.filter((s) => s.quantity <= s.minThreshold),
    [stock]
  );

  const displayedStock = useMemo(
    () => (showLowOnly ? lowStockItems : stock),
    [showLowOnly, lowStockItems, stock]
  );

  const handleAddStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    const qty = Number(newQty);
    const threshold = Number(newThreshold);
    const cost = Number(newCost);

    if (!trimmed) {
      onNotify('error', 'Please enter a stock item name.');
      return;
    }
    if (!Number.isFinite(qty) || qty < 0) {
      onNotify('error', 'Initial stock quantity cannot be negative.');
      return;
    }
    if (!Number.isFinite(threshold) || threshold < 0) {
      onNotify('error', 'Low-stock threshold cannot be negative.');
      return;
    }

    const item: StockItem = {
      id: `stock_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      quantity: Math.round(qty * 10000) / 10000,
      unit: newUnit,
      minThreshold: Math.max(0, threshold),
      costPerUnit: Number.isFinite(cost) && cost >= 0 ? cost : 0,
      updatedAt: new Date().toISOString(),
    };

    await onSaveStockItem(item);
    setNewName('');
    setNewQty('0');
    setNewThreshold('2');
    setNewCost('0');
    onNotify('success', `Added "${trimmed}" to inventory.`);
  };

  const startEdit = (item: StockItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditQty(String(item.quantity));
    setEditUnit(item.unit);
    setEditThreshold(String(item.minThreshold));
    setEditCost(String(item.costPerUnit));
  };

  const saveEdit = async (item: StockItem) => {
    const trimmed = editName.trim();
    const qty = Number(editQty);
    const threshold = Number(editThreshold);
    const cost = Number(editCost);

    if (!trimmed || !Number.isFinite(qty) || !Number.isFinite(threshold) || !Number.isFinite(cost)) {
      onNotify('error', 'Please enter valid numbers for stock fields.');
      return;
    }
    if (qty < 0) {
      onNotify('error', 'Stock quantity cannot be set below zero.');
      return;
    }

    await onSaveStockItem({
      ...item,
      name: trimmed,
      quantity: Math.round(qty * 10000) / 10000,
      unit: editUnit,
      minThreshold: Math.max(0, threshold),
      costPerUnit: Math.max(0, cost),
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    onNotify('success', `Updated stock item "${trimmed}".`);
  };

  const handleSubmitPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseTarget || savingPurchase) return;
    const qty = Number(purchaseQty);
    const cost = Number(purchaseCost);
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify('error', 'Purchase quantity must be greater than zero.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      onNotify('error', 'Purchase cost cannot be negative.');
      return;
    }

    setSavingPurchase(true);
    try {
      await onRecordPurchase({
        stockId: purchaseTarget.id,
        purchaseQty: qty,
        totalCost: cost,
        supplier: purchaseSupplier,
        alsoRecordExpense: alsoLogExpense,
      });
      onNotify(
        'success',
        `Added ${qty} ${purchaseTarget.unit} of ${purchaseTarget.name}.`
      );
      setPurchaseTarget(null);
      setPurchaseQty('');
      setPurchaseCost('');
      setPurchaseSupplier('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to record purchase.');
    } finally {
      setSavingPurchase(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Sub-tabs & Low-stock notice */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-[#131d18] p-1 border border-slate-200 dark:border-emerald-950">
          <button
            type="button"
            onClick={() => setSubTab('levels')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'levels'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Stock Levels ({stock.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'history'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Purchase History ({purchases.length})
          </button>
        </div>

        {lowStockItems.length > 0 && subTab === 'levels' && (
          <button
            type="button"
            onClick={() => setShowLowOnly((v) => !v)}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              showLowOnly
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>
              {lowStockItems.length} Low Stock {showLowOnly ? '(Showing Only Low)' : 'Alerts'}
            </span>
          </button>
        )}
      </div>

      {subTab === 'levels' ? (
        <>
          {/* Add Custom Stock Item */}
          <form
            onSubmit={handleAddStock}
            className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <PackagePlus className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
              <span>Add Custom Stock Item</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-3">
                <label htmlFor="stock-new-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Ingredient Name
                </label>
                <input
                  id="stock-new-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Zeera"
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="stock-new-qty" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Initial Qty
                </label>
                <input
                  id="stock-new-qty"
                  type="number"
                  min="0"
                  step="0.01"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="stock-new-unit" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Unit
                </label>
                <select
                  id="stock-new-unit"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value as StockUnit)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
                >
                  {UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="stock-new-alert" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Alert Below
                </label>
                <input
                  id="stock-new-alert"
                  type="number"
                  min="0"
                  step="0.1"
                  value={newThreshold}
                  onChange={(e) => setNewThreshold(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-1">
                <label htmlFor="stock-new-cost" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Unit Cost
                </label>
                <input
                  id="stock-new-cost"
                  type="number"
                  min="0"
                  step="1"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-sm tabular-nums text-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Stock</span>
                </button>
              </div>
            </div>
          </form>

          {/* Stock Table / List */}
          <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-emerald-950 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0d1612]">
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4 text-right">Available</th>
                    <th className="py-3 px-4 text-right">Alert At</th>
                    <th className="py-3 px-4 text-right">Cost / Unit</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
                  {displayedStock.map((item) => {
                    const isLow = item.quantity <= item.minThreshold;
                    const isEditing = editingId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-emerald-950/20"
                      >
                        <td className="py-3 px-4">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              aria-label="Edit stock name"
                              className="w-full min-h-[38px] rounded border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-sm"
                            />
                          ) : (
                            <div>
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {item.name}
                              </div>
                              {isLow && (
                                <div className="text-xs font-medium text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 mt-0.5">
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                  <span>Low stock</span>
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={editQty}
                                onChange={(e) => setEditQty(e.target.value)}
                                aria-label="Edit stock quantity"
                                className="w-20 min-h-[38px] rounded border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-right text-sm"
                              />
                              <select
                                value={editUnit}
                                onChange={(e) => setEditUnit(e.target.value as StockUnit)}
                                aria-label="Edit stock unit"
                                className="min-h-[38px] rounded border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-xs"
                              >
                                {UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {u}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ) : (
                            <span
                              className={`font-bold ${
                                isLow
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {item.quantity} {item.unit}
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={editThreshold}
                              onChange={(e) => setEditThreshold(e.target.value)}
                              aria-label="Edit low stock threshold"
                              className="w-20 min-h-[38px] rounded border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-right text-sm"
                            />
                          ) : (
                            `${item.minThreshold} ${item.unit}`
                          )}
                        </td>

                        <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                          {isEditing ? (
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editCost}
                              onChange={(e) => setEditCost(e.target.value)}
                              aria-label="Edit cost per unit"
                              className="w-24 min-h-[38px] rounded border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2 text-right text-sm"
                            />
                          ) : item.costPerUnit > 0 ? (
                            `${formatCurrency(item.costPerUnit, settings.currencySymbol)} / ${item.unit}`
                          ) : (
                            <span className="text-xs text-slate-400">Not set</span>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => saveEdit(item)}
                                aria-label={`Save ${item.name}`}
                                className="min-h-[36px] px-2.5 rounded-lg bg-[#14532d] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                aria-label="Cancel edit"
                                className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-xs cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setPurchaseTarget(item);
                                  setPurchaseQty('');
                                  setPurchaseCost('');
                                  setPurchaseSupplier('');
                                }}
                                className="min-h-[38px] px-3 rounded-lg bg-[#14532d] text-white text-xs font-medium hover:bg-[#166534] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>Purchase</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(item)}
                                aria-label={`Edit ${item.name}`}
                                className="min-h-[38px] min-w-[38px] rounded-lg border border-slate-200 dark:border-emerald-900 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/50 cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                aria-label={`Delete ${item.name}`}
                                className="min-h-[38px] min-w-[38px] rounded-lg border border-red-200 dark:border-red-900/60 inline-flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Purchase History */
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
          {purchases.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No stock purchases recorded yet. Click &ldquo;Purchase&rdquo; on any inventory item to log stock received.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-emerald-950 text-xs font-semibold text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0d1612]">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Item</th>
                    <th className="py-3 px-4 text-right">Qty Added</th>
                    <th className="py-3 px-4 text-right">Total Cost</th>
                    <th className="py-3 px-4 text-right">Unit Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(p.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white">
                        {p.stockName}
                        {p.supplier ? (
                          <span className="block text-xs text-slate-500 dark:text-slate-400 font-normal">
                            Supplier: {p.supplier}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-medium">
                        +{p.quantity} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        {formatCurrency(p.totalCost, settings.currencySymbol)}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {formatCurrency(p.unitCost, settings.currencySymbol)} / {p.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Record Purchase Modal */}
      {purchaseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSubmitPurchase}
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-modal-title"
            className="w-full max-w-md rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 id="purchase-modal-title" className="text-lg font-semibold text-slate-900 dark:text-white">
                Record Purchase: {purchaseTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setPurchaseTarget(null)}
                aria-label="Close purchase modal"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Current Stock: {purchaseTarget.quantity} {purchaseTarget.unit}
            </p>

            <div>
              <label htmlFor="purchase-qty-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Quantity Purchased ({purchaseTarget.unit})
              </label>
              <input
                id="purchase-qty-input"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={purchaseQty}
                onChange={(e) => setPurchaseQty(e.target.value)}
                placeholder={`e.g. 25`}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="purchase-cost-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Total Purchase Cost ({settings.currencySymbol})
              </label>
              <input
                id="purchase-cost-input"
                type="number"
                min="0"
                step="1"
                required
                value={purchaseCost}
                onChange={(e) => setPurchaseCost(e.target.value)}
                placeholder="e.g. 7500"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="purchase-supplier-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Supplier / Market Note (Optional)
              </label>
              <input
                id="purchase-supplier-input"
                type="text"
                value={purchaseSupplier}
                onChange={(e) => setPurchaseSupplier(e.target.value)}
                placeholder="e.g., Haripur Mandi"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoLogExpense}
                onChange={(e) => setAlsoLogExpense(e.target.checked)}
                className="w-4 h-4 accent-[#14532d]"
              />
              <span>Also record total cost in Daily Expenses</span>
            </label>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPurchaseTarget(null)}
                className="flex-1 min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPurchase}
                className="flex-1 min-h-[44px] rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-50 cursor-pointer"
              >
                {savingPurchase ? 'Saving...' : 'Save Purchase'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete stock item?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" from inventory? Make sure it is removed from any recipes first.`
            : ''
        }
        confirmLabel="Delete Stock"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await onDeleteStockItem(target.id);
          onNotify('success', `Deleted "${target.name}".`);
        }}
      />
    </div>
  );
};

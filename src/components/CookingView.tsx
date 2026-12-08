import React, { useMemo, useState } from 'react';
import { AlertTriangle, ChefHat, Edit3, Plus, Trash2, CheckCircle2 } from 'lucide-react';
import type {
  AppSettings,
  CookingRecord,
  DishType,
  Recipe,
  RecipeIngredient,
  StockItem,
  StockUnit,
} from '../types';
import {
  areUnitsCompatible,
  buildCookingIngredientUsages,
  calculateRecipeRequirements,
  formatCurrency,
  formatDateTime,
  getLocalDateKey,
} from '../utils/calculations';
import { ConfirmDialog } from './ConfirmDialog';

interface CookingViewProps {
  recipes: Recipe[];
  stock: StockItem[];
  cookingRecords: CookingRecord[];
  settings: AppSettings;
  onSaveRecipe: (recipe: Recipe) => Promise<void>;
  onConfirmCooking: (params: {
    record: CookingRecord;
    allowNegativeOverride: boolean;
  }) => Promise<{ duplicatePrevented: boolean }>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const UNITS: StockUnit[] = ['kg', 'grams', 'litres', 'ml', 'pieces'];

export const CookingView: React.FC<CookingViewProps> = ({
  recipes,
  stock,
  cookingRecords,
  settings,
  onSaveRecipe,
  onConfirmCooking,
  onNotify,
}) => {
  const [activeDish, setActiveDish] = useState<DishType>('chicken_biryani');
  const [batchQtyInput, setBatchQtyInput] = useState('1');
  const [cookingNotes, setCookingNotes] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [showOverrideConfirm, setShowOverrideConfirm] = useState(false);

  // Unique idempotency key per batch session so double clicks never double-deduct stock
  const [batchSessionKey, setBatchSessionKey] = useState(
    () => `cook_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );

  // Recipe editor state
  const [editingRecipe, setEditingRecipe] = useState(false);
  const [selectedStockId, setSelectedStockId] = useState(() => stock[0]?.id || '');
  const [ingQtyPerUnit, setIngQtyPerUnit] = useState('');
  const [ingUnit, setIngUnit] = useState<StockUnit>(() => stock[0]?.unit || 'kg');

  const currentRecipe = useMemo(() => {
    return (
      recipes.find((r) => r.id === activeDish) || {
        id: activeDish,
        dishName: activeDish === 'chicken_biryani' ? 'Chicken Biryani' : 'Shami Kabab',
        baseUnitLabel: activeDish === 'chicken_biryani' ? '1 kg Rice' : '1 Kabab',
        ingredients: [],
        updatedAt: new Date().toISOString(),
      }
    );
  }, [recipes, activeDish]);

  const batchQty = Math.max(0, Number(batchQtyInput) || 0);

  const calculation = useMemo(
    () => calculateRecipeRequirements(currentRecipe, batchQty, stock),
    [currentRecipe, batchQty, stock]
  );

  const dishHistory = useMemo(
    () => cookingRecords.filter((c) => c.dishType === activeDish),
    [cookingRecords, activeDish]
  );

  const switchDish = (dish: DishType) => {
    setActiveDish(dish);
    setBatchQtyInput(dish === 'chicken_biryani' ? '5' : '50');
    setEditingRecipe(false);
    setBatchSessionKey(`cook_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  };

  const handleAddIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    const stockItem = stock.find((s) => s.id === selectedStockId);
    const qty = Number(ingQtyPerUnit);

    if (!stockItem) {
      onNotify('error', 'Please select an ingredient from inventory.');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify('error', 'Quantity per batch unit must be greater than zero.');
      return;
    }
    if (!areUnitsCompatible(ingUnit, stockItem.unit)) {
      onNotify(
        'error',
        `Unit mismatch: ${stockItem.name} is tracked in "${stockItem.unit}", which cannot convert from "${ingUnit}".`
      );
      return;
    }

    const updatedIngredients: RecipeIngredient[] = [
      ...currentRecipe.ingredients.filter((i) => i.stockId !== stockItem.id),
      {
        stockId: stockItem.id,
        stockName: stockItem.name,
        quantityPerUnit: qty,
        unit: ingUnit,
      },
    ];

    await onSaveRecipe({
      ...currentRecipe,
      ingredients: updatedIngredients,
      updatedAt: new Date().toISOString(),
    });
    setEditingRecipe(true);
    setIngQtyPerUnit('');
    onNotify('success', `Saved "${stockItem.name}" in ${currentRecipe.dishName} recipe.`);
  };

  const handleRemoveIngredient = async (stockId: string) => {
    await onSaveRecipe({
      ...currentRecipe,
      ingredients: currentRecipe.ingredients.filter((i) => i.stockId !== stockId),
      updatedAt: new Date().toISOString(),
    });
    onNotify('info', 'Ingredient removed from recipe.');
  };

  const executeCooking = async (allowNegativeOverride: boolean) => {
    if (isConfirming) return;
    if (currentRecipe.ingredients.length === 0) {
      onNotify('error', 'Please configure at least one recipe ingredient before cooking.');
      return;
    }
    if (batchQty <= 0) {
      onNotify('error', 'Please enter a valid batch quantity greater than zero.');
      return;
    }
    if (calculation.hasIncompatibleUnits) {
      onNotify('error', 'Fix incompatible ingredient units in the recipe first.');
      return;
    }

    setIsConfirming(true);
    try {
      const now = new Date();
      const usages = buildCookingIngredientUsages(calculation, stock);
      const record: CookingRecord = {
        id: `cookrec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        idempotencyKey: batchSessionKey,
        dishType: activeDish,
        dishName: currentRecipe.dishName,
        batchQuantity: batchQty,
        batchUnitLabel: activeDish === 'chicken_biryani' ? 'kg Rice' : 'Kababs',
        ingredientsUsed: usages,
        totalBatchCost: calculation.totalEstimatedCost,
        hasMissingCosts: calculation.hasMissingCosts,
        notes: cookingNotes.trim() || undefined,
        dateKey: getLocalDateKey(now),
        createdAt: now.toISOString(),
      };

      const res = await onConfirmCooking({ record, allowNegativeOverride });
      if (res.duplicatePrevented) {
        onNotify('info', 'This cooking batch was already confirmed. Duplicate stock deduction prevented.');
      } else {
        onNotify(
          'success',
          `Confirmed ${batchQty} ${record.batchUnitLabel} of ${currentRecipe.dishName}. Inventory updated.`
        );
      }

      // Generate a new session key and clear notes so another click cannot replay
      setBatchSessionKey(`cook_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
      setCookingNotes('');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to confirm cooking.');
    } finally {
      setIsConfirming(false);
    }
  };

  const handleConfirmClick = () => {
    if (currentRecipe.ingredients.length === 0) {
      onNotify('error', 'Configure your actual recipe ingredients before confirming cooking.');
      return;
    }
    if (batchQty <= 0) {
      onNotify('error', 'Enter a batch quantity greater than zero.');
      return;
    }
    if (calculation.hasInsufficientStock) {
      setShowOverrideConfirm(true);
      return;
    }
    void executeCooking(false);
  };

  return (
    <div className="space-y-6">
      {/* Dish Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-[#131d18] p-1 border border-slate-200 dark:border-emerald-950">
          <button
            type="button"
            onClick={() => switchDish('chicken_biryani')}
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeDish === 'chicken_biryani'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Chicken Biryani
          </button>
          <button
            type="button"
            onClick={() => switchDish('shami_kabab')}
            className={`min-h-[42px] px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
              activeDish === 'shami_kabab'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Shami Kabab
          </button>
        </div>

        <button
          type="button"
          onClick={() => setEditingRecipe((v) => !v)}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#131d18] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center gap-2 cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
          <span>{editingRecipe ? 'Hide Recipe Editor' : 'Edit Business Recipe'}</span>
        </button>
      </div>

      {/* Editable Recipe Settings */}
      {(editingRecipe || currentRecipe.ingredients.length === 0) && (
        <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {currentRecipe.dishName} Recipe (Per {currentRecipe.baseUnitLabel})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enter your actual restaurant ingredient quantities per {currentRecipe.baseUnitLabel}. Nothing is pre-guessed.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddIngredient} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-5">
              <label htmlFor="recipe-stock-select" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Inventory Ingredient
              </label>
              <select
                id="recipe-stock-select"
                value={selectedStockId || stock[0]?.id || ''}
                onChange={(e) => {
                  const chosen = stock.find((s) => s.id === e.target.value);
                  setSelectedStockId(e.target.value);
                  if (chosen) setIngUnit(chosen.unit);
                }}
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
              >
                {stock.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Stock unit: {s.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="recipe-qty-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Qty per {currentRecipe.baseUnitLabel}
              </label>
              <input
                id="recipe-qty-input"
                type="number"
                min="0.001"
                step="0.001"
                value={ingQtyPerUnit}
                onChange={(e) => setIngQtyPerUnit(e.target.value)}
                placeholder="e.g. 0.5"
                className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="recipe-unit-select" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Unit
              </label>
              <select
                id="recipe-unit-select"
                value={ingUnit}
                onChange={(e) => setIngUnit(e.target.value as StockUnit)}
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
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </form>

          {currentRecipe.ingredients.length > 0 && (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60 border border-slate-200 dark:border-emerald-950 rounded-lg overflow-hidden">
              {currentRecipe.ingredients.map((ing) => (
                <div
                  key={ing.stockId}
                  className="px-4 py-2.5 flex items-center justify-between text-sm bg-slate-50/50 dark:bg-[#0d1612]"
                >
                  <div>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {ing.stockName}
                    </span>
                    <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-300">
                      {ing.quantityPerUnit} {ing.unit} per {currentRecipe.baseUnitLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveIngredient(ing.stockId)}
                    aria-label={`Remove ${ing.stockName} from recipe`}
                    className="p-2 rounded text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Batch Cooking Calculator & Confirmation */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1 max-w-xs">
            <label
              htmlFor="cooking-batch-qty"
              className="block text-sm font-semibold text-slate-900 dark:text-white mb-1.5"
            >
              {activeDish === 'chicken_biryani'
                ? 'Daily Rice Quantity (kg)'
                : 'Number of Shami Kababs / Batch Qty'}
            </label>
            <input
              id="cooking-batch-qty"
              type="number"
              min="0.1"
              step="0.5"
              value={batchQtyInput}
              onChange={(e) => setBatchQtyInput(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-4 text-lg font-bold tabular-nums text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14532d]"
            />
          </div>

          <div className="flex-1">
            <label
              htmlFor="cooking-batch-notes"
              className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
            >
              Batch Note (Optional)
            </label>
            <input
              id="cooking-batch-notes"
              type="text"
              value={cookingNotes}
              onChange={(e) => setCookingNotes(e.target.value)}
              placeholder="e.g., Morning Deg #1"
              className="w-full min-h-[48px] rounded-xl border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Ingredients Preview */}
        {currentRecipe.ingredients.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 dark:border-emerald-900 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Configure your {currentRecipe.dishName} recipe above to preview required ingredients and deduct inventory automatically.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto border border-slate-200 dark:border-emerald-950 rounded-xl">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-[#0d1612] border-b border-slate-200 dark:border-emerald-950 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4">Ingredient</th>
                    <th className="py-2.5 px-4 text-right">Required</th>
                    <th className="py-2.5 px-4 text-right">Available</th>
                    <th className="py-2.5 px-4 text-right">After Cooking</th>
                    <th className="py-2.5 px-4 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 tabular-nums">
                  {calculation.requirements.map((req) => {
                    const after = Math.round((req.stockAvailable - req.deductedInStockUnit) * 10000) / 10000;
                    return (
                      <tr key={req.stockId}>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white">
                          {req.stockName}
                          {req.insufficientStock && (
                            <span className="block text-xs text-red-600 dark:text-red-400 font-normal">
                              Short by {req.shortageInStockUnit} {req.stockUnit}
                            </span>
                          )}
                          {req.unitIncompatible && (
                            <span className="block text-xs text-red-600 dark:text-red-400 font-normal">
                              Incompatible unit ({req.recipeUnit} vs {req.stockUnit})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold">
                          {req.requiredQty} {req.recipeUnit}
                        </td>
                        <td className="py-2.5 px-4 text-right text-slate-600 dark:text-slate-300">
                          {req.stockAvailable} {req.stockUnit}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-semibold ${
                            after < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {after} {req.stockUnit}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          {req.costMissing ? (
                            <span className="text-xs text-amber-600 dark:text-amber-400">
                              Cost not set
                            </span>
                          ) : (
                            formatCurrency(req.estimatedCost, settings.currencySymbol)
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {calculation.hasInsufficientStock && (
              <div className="flex items-start gap-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 p-3.5 text-sm text-red-800 dark:text-red-300">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <strong>Insufficient Stock Warning:</strong> Some ingredients do not have enough stock for this batch. Record purchases in Inventory or confirm carefully if physical stock exists.
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-emerald-950">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Total Batch Cost {calculation.hasMissingCosts ? '(Estimated — some unit costs missing)' : '(Calculated)'}
                </div>
                <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(calculation.totalEstimatedCost, settings.currencySymbol)}
                </div>
              </div>

              <button
                type="button"
                onClick={handleConfirmClick}
                disabled={isConfirming || batchQty <= 0 || calculation.hasIncompatibleUnits}
                className="min-h-[48px] px-6 rounded-xl bg-[#14532d] text-white font-semibold text-sm hover:bg-[#166534] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <ChefHat className="w-4 h-4" />
                <span>
                  {isConfirming ? 'Deducting Stock...' : `Confirm ${currentRecipe.dishName} Cooking`}
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Cooking History */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {currentRecipe.dishName} Cooking History ({dishHistory.length})
          </h3>
        </div>
        {dishHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No confirmed {currentRecipe.dishName} batches recorded yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
            {dishHistory.map((rec) => (
              <div key={rec.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      {rec.batchQuantity} {rec.batchUnitLabel}
                    </span>
                    {rec.notes && (
                      <>
                        <span className="text-slate-400" aria-hidden="true">·</span>
                        <span className="font-normal text-slate-600 dark:text-slate-300">
                          {rec.notes}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {formatDateTime(rec.createdAt)} ·{' '}
                    {rec.ingredientsUsed
                      .map((u) => `${u.stockName}: ${u.quantityUsed} ${u.unit}`)
                      .join(', ')}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(rec.totalBatchCost, settings.currencySymbol)}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {rec.hasMissingCosts ? 'Partial cost' : 'Full cost'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={showOverrideConfirm}
        title="Warning: Stock will go negative"
        message="One or more ingredients have insufficient stock in the database. Continuing will push inventory below zero. Are you sure you want to deduct stock anyway?"
        confirmLabel="Yes, Deduct Anyway"
        destructive
        onCancel={() => setShowOverrideConfirm(false)}
        onConfirm={() => {
          setShowOverrideConfirm(false);
          void executeCooking(true);
        }}
      />
    </div>
  );
};

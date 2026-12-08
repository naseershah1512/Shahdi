import type {
  BackupPayload,
  CookingIngredientUsage,
  CookingRecord,
  Expense,
  LeftoverRecord,
  Order,
  OrderItem,
  Recipe,
  ReportPeriod,
  StockItem,
  StockUnit,
} from '../types';

/**
 * Returns local YYYY-MM-DD date string without UTC shift.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatCurrency(amount: number, symbol = 'Rs.'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.round(safe * 100) / 100);
  return `${symbol} ${formatted}`;
}

export function formatDateTime(isoString: string): string {
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-PK', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function calculateOrderTotals(
  items: Array<{ menuItemId: string; name: string; unitPrice: number; quantity: number }>,
  discountAmount = 0,
  discountsEnabled = false
): { items: OrderItem[]; subtotal: number; discountAmount: number; total: number } {
  const normalizedItems: OrderItem[] = items
    .filter((item) => item.quantity > 0)
    .map((item) => {
      const qty = Math.max(0, Math.floor(item.quantity));
      const price = Math.max(0, Number(item.unitPrice) || 0);
      return {
        menuItemId: item.menuItemId,
        name: item.name,
        unitPrice: price,
        quantity: qty,
        lineTotal: Math.round(qty * price * 100) / 100,
      };
    });

  const subtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const effectiveDiscount = discountsEnabled
    ? Math.min(subtotal, Math.max(0, Number(discountAmount) || 0))
    : 0;
  const total = Math.max(0, Math.round((subtotal - effectiveDiscount) * 100) / 100);

  return {
    items: normalizedItems,
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount: Math.round(effectiveDiscount * 100) / 100,
    total,
  };
}

/**
 * Converts a quantity from `fromUnit` to `toUnit` for compatible metric units.
 * Returns null if units are incompatible (e.g., kg to litres).
 */
export function convertStockUnits(
  quantity: number,
  fromUnit: StockUnit,
  toUnit: StockUnit
): number | null {
  if (fromUnit === toUnit) return quantity;
  if (fromUnit === 'grams' && toUnit === 'kg') return quantity / 1000;
  if (fromUnit === 'kg' && toUnit === 'grams') return quantity * 1000;
  if (fromUnit === 'ml' && toUnit === 'litres') return quantity / 1000;
  if (fromUnit === 'litres' && toUnit === 'ml') return quantity * 1000;
  return null;
}

export function areUnitsCompatible(a: StockUnit, b: StockUnit): boolean {
  return convertStockUnits(1, a, b) !== null;
}

export interface RecipeCalculationResult {
  requirements: Array<{
    stockId: string;
    stockName: string;
    requiredQty: number;
    recipeUnit: StockUnit;
    stockAvailable: number;
    stockUnit: StockUnit;
    deductedInStockUnit: number;
    unitIncompatible: boolean;
    stockMissing: boolean;
    insufficientStock: boolean;
    shortageInStockUnit: number;
    estimatedCost: number;
    costMissing: boolean;
  }>;
  totalEstimatedCost: number;
  hasMissingCosts: boolean;
  hasInsufficientStock: boolean;
  hasIncompatibleUnits: boolean;
}

export function calculateRecipeRequirements(
  recipe: Recipe,
  batchQuantity: number,
  stockList: StockItem[]
): RecipeCalculationResult {
  const safeBatch = Math.max(0, Number(batchQuantity) || 0);
  const stockMap = new Map(stockList.map((s) => [s.id, s]));

  let totalEstimatedCost = 0;
  let hasMissingCosts = false;
  let hasInsufficientStock = false;
  let hasIncompatibleUnits = false;

  const requirements = recipe.ingredients.map((ing) => {
    const stockItem = stockMap.get(ing.stockId);
    const requiredQty = Math.round(ing.quantityPerUnit * safeBatch * 10000) / 10000;

    if (!stockItem) {
      hasInsufficientStock = true;
      hasMissingCosts = true;
      return {
        stockId: ing.stockId,
        stockName: ing.stockName,
        requiredQty,
        recipeUnit: ing.unit,
        stockAvailable: 0,
        stockUnit: ing.unit,
        deductedInStockUnit: requiredQty,
        unitIncompatible: false,
        stockMissing: true,
        insufficientStock: requiredQty > 0,
        shortageInStockUnit: requiredQty,
        estimatedCost: 0,
        costMissing: true,
      };
    }

    const converted = convertStockUnits(requiredQty, ing.unit, stockItem.unit);
    if (converted === null) {
      hasIncompatibleUnits = true;
      hasMissingCosts = true;
      return {
        stockId: ing.stockId,
        stockName: stockItem.name,
        requiredQty,
        recipeUnit: ing.unit,
        stockAvailable: stockItem.quantity,
        stockUnit: stockItem.unit,
        deductedInStockUnit: 0,
        unitIncompatible: true,
        stockMissing: false,
        insufficientStock: false,
        shortageInStockUnit: 0,
        estimatedCost: 0,
        costMissing: true,
      };
    }

    const deductedInStockUnit = Math.round(converted * 10000) / 10000;
    const shortage = Math.max(0, Math.round((deductedInStockUnit - stockItem.quantity) * 10000) / 10000);
    const insufficient = deductedInStockUnit > stockItem.quantity + 1e-9;
    if (insufficient) {
      hasInsufficientStock = true;
    }

    const costMissing = !(stockItem.costPerUnit > 0);
    if (costMissing && deductedInStockUnit > 0) {
      hasMissingCosts = true;
    }

    const estimatedCost = costMissing
      ? 0
      : Math.round(deductedInStockUnit * stockItem.costPerUnit * 100) / 100;
    totalEstimatedCost += estimatedCost;

    return {
      stockId: stockItem.id,
      stockName: stockItem.name,
      requiredQty,
      recipeUnit: ing.unit,
      stockAvailable: stockItem.quantity,
      stockUnit: stockItem.unit,
      deductedInStockUnit,
      unitIncompatible: false,
      stockMissing: false,
      insufficientStock: insufficient,
      shortageInStockUnit: shortage,
      estimatedCost,
      costMissing,
    };
  });

  return {
    requirements,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    hasMissingCosts,
    hasInsufficientStock,
    hasIncompatibleUnits,
  };
}

export function buildCookingIngredientUsages(
  calc: RecipeCalculationResult,
  stockList: StockItem[]
): CookingIngredientUsage[] {
  const stockMap = new Map(stockList.map((s) => [s.id, s]));
  return calc.requirements.map((req) => {
    const stockItem = stockMap.get(req.stockId);
    const unitCostAtCooking = stockItem?.costPerUnit || 0;
    return {
      stockId: req.stockId,
      stockName: req.stockName,
      quantityUsed: req.requiredQty,
      unit: req.recipeUnit,
      stockUnit: req.stockUnit,
      deductedInStockUnit: req.deductedInStockUnit,
      unitCostAtCooking,
      lineCost: req.estimatedCost,
      costMissing: req.costMissing,
    };
  });
}

export function isDateKeyInPeriod(
  dateKey: string,
  period: ReportPeriod,
  referenceDate: Date = new Date()
): boolean {
  const todayKey = getLocalDateKey(referenceDate);
  if (period === 'daily') {
    return dateKey === todayKey;
  }

  const ref = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  if (period === 'weekly') {
    // Last 7 days inclusive (today and previous 6 days)
    const start = new Date(ref);
    start.setDate(start.getDate() - 6);
    const startKey = getLocalDateKey(start);
    return dateKey >= startKey && dateKey <= todayKey;
  }

  // Monthly: current calendar month
  const monthPrefix = todayKey.slice(0, 7); // YYYY-MM
  return dateKey.startsWith(monthPrefix);
}

export interface FinancialSummary {
  totalSales: number;
  completedOrdersCount: number;
  cancelledOrdersCount: number;
  totalExpenses: number;
  totalCookingCost: number;
  netProfit: number; // totalSales - totalExpenses
  profitAfterCookingAndExpenses: number;
  profitStatus: 'calculated' | 'estimated';
  missingCostReasons: string[];
  totalLeftoversPlates: number;
  totalLeftoversKg: number;
}

export function calculateFinancialSummary(
  orders: Order[],
  expenses: Expense[],
  cookingRecords: CookingRecord[],
  leftovers: LeftoverRecord[],
  period: ReportPeriod,
  referenceDate: Date = new Date()
): FinancialSummary {
  const periodOrders = orders.filter((o) => isDateKeyInPeriod(o.dateKey, period, referenceDate));
  const completedOrders = periodOrders.filter((o) => o.status === 'completed');
  const cancelledOrders = periodOrders.filter((o) => o.status === 'cancelled');

  const totalSales = completedOrders.reduce((sum, o) => sum + o.total, 0);

  const periodExpenses = expenses.filter((e) => isDateKeyInPeriod(e.dateKey, period, referenceDate));
  const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);

  const periodCooking = cookingRecords.filter((c) =>
    isDateKeyInPeriod(c.dateKey, period, referenceDate)
  );
  const totalCookingCost = periodCooking.reduce((sum, c) => sum + c.totalBatchCost, 0);

  const periodLeftovers = leftovers.filter((l) =>
    isDateKeyInPeriod(l.dateKey, period, referenceDate)
  );
  const totalLeftoversPlates = periodLeftovers
    .filter((l) => l.unit === 'plates')
    .reduce((sum, l) => sum + l.quantity, 0);
  const totalLeftoversKg = periodLeftovers
    .filter((l) => l.unit === 'kg')
    .reduce((sum, l) => sum + l.quantity, 0);

  const missingCostReasons: string[] = [];
  if (completedOrders.length > 0 && periodCooking.length === 0 && totalExpenses === 0) {
    missingCostReasons.push('No daily expenses or cooking batch costs recorded for this period');
  }
  if (periodCooking.some((c) => c.hasMissingCosts)) {
    missingCostReasons.push('One or more cooking batches used ingredients with Rs. 0 unit cost');
  }

  const profitStatus: 'calculated' | 'estimated' =
    missingCostReasons.length > 0 ? 'estimated' : 'calculated';

  const netProfit = Math.round((totalSales - totalExpenses) * 100) / 100;
  const profitAfterCookingAndExpenses =
    Math.round((totalSales - totalExpenses - totalCookingCost) * 100) / 100;

  return {
    totalSales: Math.round(totalSales * 100) / 100,
    completedOrdersCount: completedOrders.length,
    cancelledOrdersCount: cancelledOrders.length,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    totalCookingCost: Math.round(totalCookingCost * 100) / 100,
    netProfit,
    profitAfterCookingAndExpenses,
    profitStatus,
    missingCostReasons,
    totalLeftoversPlates: Math.round(totalLeftoversPlates * 100) / 100,
    totalLeftoversKg: Math.round(totalLeftoversKg * 100) / 100,
  };
}

export interface DailySeriesPoint {
  dateKey: string;
  label: string;
  sales: number;
  expenses: number;
  profit: number;
}

export function buildDailySeries(
  orders: Order[],
  expenses: Expense[],
  daysCount = 7,
  referenceDate: Date = new Date()
): DailySeriesPoint[] {
  const points: DailySeriesPoint[] = [];
  const base = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );

  for (let i = daysCount - 1; i >= 0; i--) {
    const d = new Date(base);
    d.setDate(d.getDate() - i);
    const key = getLocalDateKey(d);
    const label = d.toLocaleDateString('en-PK', { weekday: 'short', day: 'numeric' });
    const daySales = orders
      .filter((o) => o.dateKey === key && o.status === 'completed')
      .reduce((sum, o) => sum + o.total, 0);
    const dayExpenses = expenses
      .filter((e) => e.dateKey === key)
      .reduce((sum, e) => sum + e.amount, 0);
    points.push({
      dateKey: key,
      label,
      sales: Math.round(daySales * 100) / 100,
      expenses: Math.round(dayExpenses * 100) / 100,
      profit: Math.round((daySales - dayExpenses) * 100) / 100,
    });
  }

  return points;
}

export interface ItemSalesSummary {
  menuItemId: string;
  name: string;
  quantitySold: number;
  revenue: number;
}

export function aggregateItemSales(
  orders: Order[],
  period: ReportPeriod | 'all',
  referenceDate: Date = new Date()
): ItemSalesSummary[] {
  const map = new Map<string, ItemSalesSummary>();

  for (const order of orders) {
    if (order.status !== 'completed') continue;
    if (period !== 'all' && !isDateKeyInPeriod(order.dateKey, period, referenceDate)) continue;

    for (const item of order.items) {
      const existing = map.get(item.name);
      if (existing) {
        existing.quantitySold += item.quantity;
        existing.revenue = Math.round((existing.revenue + item.lineTotal) * 100) / 100;
      } else {
        map.set(item.name, {
          menuItemId: item.menuItemId,
          name: item.name,
          quantitySold: item.quantity,
          revenue: Math.round(item.lineTotal * 100) / 100,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue || b.quantitySold - a.quantitySold);
}

export function validateBackupPayload(raw: unknown): { valid: true; payload: BackupPayload } | { valid: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file is not a valid JSON object.' };
  }

  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'SHAH_MANAGER') {
    return { valid: false, error: 'Invalid backup signature. Expected SHAH_MANAGER backup file.' };
  }
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    return { valid: false, error: 'Missing or unsupported backup schemaVersion.' };
  }
  if (!obj.data || typeof obj.data !== 'object') {
    return { valid: false, error: 'Backup file is missing data section.' };
  }

  const data = obj.data as Record<string, unknown>;
  const requiredStores = [
    'menu',
    'orders',
    'expenses',
    'stock',
    'stockPurchases',
    'cookingRecords',
    'recipes',
    'leftovers',
    'settings',
  ];

  for (const store of requiredStores) {
    if (!Array.isArray(data[store])) {
      return { valid: false, error: `Backup data is missing array for "${store}".` };
    }
  }

  const menu = data.menu as Array<Record<string, unknown>>;
  if (menu.some((m) => typeof m.id !== 'string' || typeof m.name !== 'string' || typeof m.price !== 'number')) {
    return { valid: false, error: 'Menu records in backup are malformed.' };
  }

  const orders = data.orders as Array<Record<string, unknown>>;
  if (orders.some((o) => typeof o.id !== 'string' || !Array.isArray(o.items) || typeof o.total !== 'number')) {
    return { valid: false, error: 'Order records in backup are malformed.' };
  }

  const stock = data.stock as Array<Record<string, unknown>>;
  if (stock.some((s) => typeof s.id !== 'string' || typeof s.name !== 'string' || typeof s.quantity !== 'number')) {
    return { valid: false, error: 'Stock records in backup are malformed.' };
  }

  return { valid: true, payload: raw as BackupPayload };
}

export async function hashPin(pin: string): Promise<string> {
  const normalized = pin.trim();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(`shah_manager_pin_v1:${normalized}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback if SubtleCrypto is unavailable
  let h = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    h ^= normalized.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

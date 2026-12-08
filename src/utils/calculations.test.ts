import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateItemSales,
  buildDailySeries,
  calculateFinancialSummary,
  calculateOrderTotals,
  calculateRecipeRequirements,
  convertStockUnits,
  getLocalDateKey,
  hashPin,
  isDateKeyInPeriod,
  validateBackupPayload,
} from './calculations';
import type { CookingRecord, Expense, LeftoverRecord, Order, Recipe, StockItem } from '../types';

test('calculateOrderTotals computes line totals and ignores discount when disabled', () => {
  const result = calculateOrderTotals(
    [
      { menuItemId: 'm1', name: 'Chicken Biryani', unitPrice: 250, quantity: 2 },
      { menuItemId: 'm2', name: 'Raita', unitPrice: 40, quantity: 1 },
      { menuItemId: 'm3', name: 'Tea', unitPrice: 80, quantity: 0 },
    ],
    50,
    false
  );

  assert.equal(result.items.length, 2);
  assert.equal(result.subtotal, 540);
  assert.equal(result.discountAmount, 0);
  assert.equal(result.total, 540);
});

test('calculateOrderTotals applies capped discount when enabled', () => {
  const result = calculateOrderTotals(
    [{ menuItemId: 'm1', name: 'Chicken Biryani', unitPrice: 250, quantity: 1 }],
    300,
    true
  );
  assert.equal(result.subtotal, 250);
  assert.equal(result.discountAmount, 250);
  assert.equal(result.total, 0);
});

test('convertStockUnits converts compatible metric units and rejects incompatible ones', () => {
  assert.equal(convertStockUnits(500, 'grams', 'kg'), 0.5);
  assert.equal(convertStockUnits(2, 'kg', 'grams'), 2000);
  assert.equal(convertStockUnits(250, 'ml', 'litres'), 0.25);
  assert.equal(convertStockUnits(1.5, 'litres', 'ml'), 1500);
  assert.equal(convertStockUnits(10, 'pieces', 'pieces'), 10);
  assert.equal(convertStockUnits(1, 'kg', 'litres'), null);
});

test('calculateRecipeRequirements computes unit-converted quantities, shortage warnings, and batch cost', () => {
  const stock: StockItem[] = [
    {
      id: 's_rice',
      name: 'Rice',
      quantity: 5,
      unit: 'kg',
      minThreshold: 2,
      costPerUnit: 300,
      updatedAt: '',
    },
    {
      id: 's_masala',
      name: 'Biryani Masala',
      quantity: 1,
      unit: 'kg',
      minThreshold: 0.2,
      costPerUnit: 1200,
      updatedAt: '',
    },
    {
      id: 's_chicken',
      name: 'Chicken',
      quantity: 2,
      unit: 'kg',
      minThreshold: 2,
      costPerUnit: 0, // missing cost
      updatedAt: '',
    },
  ];

  const recipe: Recipe = {
    id: 'chicken_biryani',
    dishName: 'Chicken Biryani',
    baseUnitLabel: '1 kg Rice',
    updatedAt: '',
    ingredients: [
      { stockId: 's_rice', stockName: 'Rice', quantityPerUnit: 1, unit: 'kg' },
      { stockId: 's_masala', stockName: 'Biryani Masala', quantityPerUnit: 100, unit: 'grams' },
      { stockId: 's_chicken', stockName: 'Chicken', quantityPerUnit: 0.8, unit: 'kg' },
    ],
  };

  const calc = calculateRecipeRequirements(recipe, 4, stock);
  assert.equal(calc.hasInsufficientStock, true); // 4 * 0.8 = 3.2 kg > 2 kg available
  assert.equal(calc.hasMissingCosts, true); // chicken costPerUnit = 0
  assert.equal(calc.requirements[1].deductedInStockUnit, 0.4); // 400g -> 0.4 kg
  assert.equal(calc.requirements[1].estimatedCost, 480); // 0.4 * 1200
  assert.equal(calc.requirements[2].shortageInStockUnit, 1.2); // 3.2 - 2.0
  assert.equal(calc.totalEstimatedCost, 1680); // (4*300) + 480 + 0
});

test('calculateFinancialSummary distinguishes calculated vs estimated profit and excludes cancelled orders', () => {
  const ref = new Date(2026, 11, 7, 12, 0, 0);
  const today = getLocalDateKey(ref);

  const orders: Order[] = [
    {
      id: 'o1',
      orderNumber: 'ORD-1',
      orderType: 'dine-in',
      customerName: 'Ali',
      customerPhone: '',
      items: [{ menuItemId: 'm1', name: 'Chicken Biryani', unitPrice: 250, quantity: 4, lineTotal: 1000 }],
      subtotal: 1000,
      discountAmount: 0,
      total: 1000,
      status: 'completed',
      dateKey: today,
      createdAt: ref.toISOString(),
      updatedAt: ref.toISOString(),
    },
    {
      id: 'o2',
      orderNumber: 'ORD-2',
      orderType: 'takeaway',
      customerName: 'Bilal',
      customerPhone: '',
      items: [{ menuItemId: 'm1', name: 'Chicken Biryani', unitPrice: 250, quantity: 2, lineTotal: 500 }],
      subtotal: 500,
      discountAmount: 0,
      total: 500,
      status: 'cancelled',
      dateKey: today,
      createdAt: ref.toISOString(),
      updatedAt: ref.toISOString(),
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'e1',
      description: 'Gas',
      amount: 400,
      category: 'Utilities',
      dateKey: today,
      createdAt: ref.toISOString(),
      updatedAt: ref.toISOString(),
    },
  ];

  const cookingMissing: CookingRecord[] = [
    {
      id: 'c1',
      idempotencyKey: 'k1',
      dishType: 'chicken_biryani',
      dishName: 'Chicken Biryani',
      batchQuantity: 2,
      batchUnitLabel: 'kg Rice',
      ingredientsUsed: [],
      totalBatchCost: 300,
      hasMissingCosts: true,
      dateKey: today,
      createdAt: ref.toISOString(),
    },
  ];

  const leftovers: LeftoverRecord[] = [
    {
      id: 'l1',
      itemName: 'Chicken Biryani',
      quantity: 3,
      unit: 'plates',
      dateKey: today,
      createdAt: ref.toISOString(),
    },
  ];

  const est = calculateFinancialSummary(orders, expenses, cookingMissing, leftovers, 'daily', ref);
  assert.equal(est.totalSales, 1000);
  assert.equal(est.completedOrdersCount, 1);
  assert.equal(est.cancelledOrdersCount, 1);
  assert.equal(est.netProfit, 600);
  assert.equal(est.profitStatus, 'estimated');
  assert.equal(est.totalLeftoversPlates, 3);

  const exact = calculateFinancialSummary(
    orders,
    expenses,
    [{ ...cookingMissing[0], hasMissingCosts: false }],
    leftovers,
    'daily',
    ref
  );
  assert.equal(exact.profitStatus, 'calculated');
});

test('period filtering, daily series, and item sales aggregation work accurately', () => {
  const ref = new Date(2026, 11, 7, 10, 0, 0);
  assert.equal(isDateKeyInPeriod('2026-12-07', 'daily', ref), true);
  assert.equal(isDateKeyInPeriod('2026-12-06', 'daily', ref), false);
  assert.equal(isDateKeyInPeriod('2026-12-01', 'weekly', ref), true);
  assert.equal(isDateKeyInPeriod('2026-11-30', 'weekly', ref), false);
  assert.equal(isDateKeyInPeriod('2026-12-01', 'monthly', ref), true);

  const series = buildDailySeries([], [], 7, ref);
  assert.equal(series.length, 7);
  assert.equal(series[6].dateKey, '2026-12-07');

  const agg = aggregateItemSales(
    [
      {
        id: 'o1',
        orderNumber: '1',
        orderType: 'dine-in',
        customerName: '',
        customerPhone: '',
        items: [
          { menuItemId: 'm1', name: 'Chicken Biryani', unitPrice: 250, quantity: 3, lineTotal: 750 },
          { menuItemId: 'm2', name: 'Tea', unitPrice: 80, quantity: 2, lineTotal: 160 },
        ],
        subtotal: 910,
        discountAmount: 0,
        total: 910,
        status: 'completed',
        dateKey: '2026-12-07',
        createdAt: ref.toISOString(),
        updatedAt: ref.toISOString(),
      },
    ],
    'daily',
    ref
  );
  assert.equal(agg[0].name, 'Chicken Biryani');
  assert.equal(agg[0].quantitySold, 3);
  assert.equal(agg[0].revenue, 750);
});

test('validateBackupPayload rejects invalid JSON structures and accepts valid backups', () => {
  assert.equal(validateBackupPayload(null).valid, false);
  assert.equal(validateBackupPayload({ app: 'OTHER' }).valid, false);
  const valid = validateBackupPayload({
    app: 'SHAH_MANAGER',
    schemaVersion: 1,
    exportedAt: '2026-12-07T00:00:00.000Z',
    data: {
      menu: [],
      orders: [],
      expenses: [],
      stock: [],
      stockPurchases: [],
      cookingRecords: [],
      recipes: [],
      leftovers: [],
      settings: [],
    },
  });
  assert.equal(valid.valid, true);
});

test('hashPin produces consistent deterministic hashes', async () => {
  const h1 = await hashPin('1234');
  const h2 = await hashPin('1234');
  const h3 = await hashPin('4321');
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

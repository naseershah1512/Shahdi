import type {
  AppSettings,
  BackupPayload,
  CookingRecord,
  DishType,
  Expense,
  LeftoverRecord,
  MenuItem,
  Order,
  Recipe,
  StockItem,
  StockPurchase,
} from '../types';
import { getLocalDateKey } from '../utils/calculations';

const DB_NAME = 'shah_manager_db';
const DB_VERSION = 1;

export const STORES = {
  MENU: 'menu',
  ORDERS: 'orders',
  EXPENSES: 'expenses',
  STOCK: 'stock',
  STOCK_PURCHASES: 'stockPurchases',
  COOKING_RECORDS: 'cookingRecords',
  RECIPES: 'recipes',
  LEFTOVERS: 'leftovers',
  SETTINGS: 'settings',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app_settings',
  businessName: 'Shah di Biryani',
  tagline: 'Apna Andaaz. Apni Pehchaan.',
  address: 'Haripur, KPK, Pakistan',
  phone: '',
  currencyCode: 'PKR',
  currencySymbol: 'Rs.',
  theme: 'light',
  discountsEnabled: false,
  receiptFooter: 'Shukriya! Visit Shah di Biryani again.',
  receiptShowPhone: true,
  receiptShowAddress: true,
  pinHash: null,
  updatedAt: new Date().toISOString(),
};

function createDefaultMenu(): MenuItem[] {
  const now = new Date().toISOString();
  return [
    { id: 'menu_chicken_biryani', name: 'Chicken Biryani', price: 250, category: 'Main', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_shami_kabab', name: 'Shami Kabab', price: 80, category: 'Sides', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_extra_rice', name: 'Extra Rice', price: 100, category: 'Main', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_raita', name: 'Raita', price: 40, category: 'Sides', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_salad', name: 'Salad', price: 30, category: 'Sides', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_cold_drinks', name: 'Cold Drinks', price: 80, category: 'Beverages', active: true, createdAt: now, updatedAt: now },
    { id: 'menu_tea', name: 'Tea', price: 80, category: 'Beverages', active: true, createdAt: now, updatedAt: now },
  ];
}

function createDefaultStock(): StockItem[] {
  const now = new Date().toISOString();
  const items: Array<{ id: string; name: string; unit: StockItem['unit']; minThreshold: number }> = [
    { id: 'stock_rice', name: 'Rice', unit: 'kg', minThreshold: 5 },
    { id: 'stock_chicken', name: 'Chicken', unit: 'kg', minThreshold: 5 },
    { id: 'stock_cooking_oil', name: 'Cooking Oil', unit: 'litres', minThreshold: 2 },
    { id: 'stock_dahi', name: 'Dahi', unit: 'kg', minThreshold: 2 },
    { id: 'stock_piyaz', name: 'Piyaz', unit: 'kg', minThreshold: 3 },
    { id: 'stock_tomato', name: 'Tomato', unit: 'kg', minThreshold: 2 },
    { id: 'stock_adrak_lehsan', name: 'Adrak-Lehsan Paste', unit: 'grams', minThreshold: 500 },
    { id: 'stock_biryani_masala', name: 'Biryani Masala', unit: 'grams', minThreshold: 250 },
    { id: 'stock_whole_spices', name: 'Whole Spices', unit: 'grams', minThreshold: 200 },
    { id: 'stock_dal_channa', name: 'Dal Channa', unit: 'kg', minThreshold: 2 },
    { id: 'stock_sugar', name: 'Sugar', unit: 'kg', minThreshold: 2 },
    { id: 'stock_shami_masala', name: 'Shami Kabab Masala', unit: 'grams', minThreshold: 200 },
  ];

  return items.map((item) => ({
    ...item,
    quantity: 0,
    costPerUnit: 0,
    updatedAt: now,
  }));
}

function createDefaultRecipes(): Recipe[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'chicken_biryani',
      dishName: 'Chicken Biryani',
      baseUnitLabel: '1 kg Rice',
      ingredients: [], // Owner configures actual business recipe — never invented
      updatedAt: now,
    },
    {
      id: 'shami_kabab',
      dishName: 'Shami Kabab',
      baseUnitLabel: '1 Kabab',
      ingredients: [], // Owner configures actual business recipe — never invented
      updatedAt: now,
    },
  ];
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.MENU)) {
        db.createObjectStore(STORES.MENU, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ORDERS)) {
        const orderStore = db.createObjectStore(STORES.ORDERS, { keyPath: 'id' });
        orderStore.createIndex('dateKey', 'dateKey', { unique: false });
        orderStore.createIndex('status', 'status', { unique: false });
        orderStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.EXPENSES)) {
        const expStore = db.createObjectStore(STORES.EXPENSES, { keyPath: 'id' });
        expStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.STOCK)) {
        db.createObjectStore(STORES.STOCK, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.STOCK_PURCHASES)) {
        const spStore = db.createObjectStore(STORES.STOCK_PURCHASES, { keyPath: 'id' });
        spStore.createIndex('stockId', 'stockId', { unique: false });
        spStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.COOKING_RECORDS)) {
        const cookStore = db.createObjectStore(STORES.COOKING_RECORDS, { keyPath: 'id' });
        cookStore.createIndex('dateKey', 'dateKey', { unique: false });
        cookStore.createIndex('dishType', 'dishType', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.RECIPES)) {
        db.createObjectStore(STORES.RECIPES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.LEFTOVERS)) {
        const leftStore = db.createObjectStore(STORES.LEFTOVERS, { keyPath: 'id' });
        leftStore.createIndex('dateKey', 'dateKey', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

export async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  const res = await reqToPromise<T[]>(store.getAll());
  await txDone(tx);
  return res;
}

export async function putInStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(item);
  await txDone(tx);
}

export async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(id);
  await txDone(tx);
}

/**
 * Seeds initial menu, stock names, empty recipes, and settings ONLY when stores are empty.
 * Never overwrites or deletes existing business data.
 */
export async function initializeDatabaseDefaults(): Promise<void> {
  const db = await openDatabase();
  const storeNames = [STORES.MENU, STORES.STOCK, STORES.RECIPES, STORES.SETTINGS];
  const tx = db.transaction(storeNames, 'readwrite');

  const menuStore = tx.objectStore(STORES.MENU);
  const stockStore = tx.objectStore(STORES.STOCK);
  const recipeStore = tx.objectStore(STORES.RECIPES);
  const settingsStore = tx.objectStore(STORES.SETTINGS);

  const [menuCount, stockCount, recipeCount, existingSettings] = await Promise.all([
    reqToPromise(menuStore.count()),
    reqToPromise(stockStore.count()),
    reqToPromise(recipeStore.count()),
    reqToPromise<AppSettings | undefined>(settingsStore.get('app_settings')),
  ]);

  if (menuCount === 0) {
    for (const item of createDefaultMenu()) {
      menuStore.put(item);
    }
  }
  if (stockCount === 0) {
    for (const item of createDefaultStock()) {
      stockStore.put(item);
    }
  }
  if (recipeCount === 0) {
    for (const r of createDefaultRecipes()) {
      recipeStore.put(r);
    }
  }
  if (!existingSettings) {
    settingsStore.put(DEFAULT_SETTINGS);
  }

  await txDone(tx);
}

export async function loadAllAppData() {
  await initializeDatabaseDefaults();
  const [
    menu,
    orders,
    expenses,
    stock,
    stockPurchases,
    cookingRecords,
    recipes,
    leftovers,
    settingsList,
  ] = await Promise.all([
    getAllFromStore<MenuItem>(STORES.MENU),
    getAllFromStore<Order>(STORES.ORDERS),
    getAllFromStore<Expense>(STORES.EXPENSES),
    getAllFromStore<StockItem>(STORES.STOCK),
    getAllFromStore<StockPurchase>(STORES.STOCK_PURCHASES),
    getAllFromStore<CookingRecord>(STORES.COOKING_RECORDS),
    getAllFromStore<Recipe>(STORES.RECIPES),
    getAllFromStore<LeftoverRecord>(STORES.LEFTOVERS),
    getAllFromStore<AppSettings>(STORES.SETTINGS),
  ]);

  const settings = settingsList.find((s) => s.id === 'app_settings') || DEFAULT_SETTINGS;

  return {
    menu,
    orders: orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    expenses: expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    stock: stock.sort((a, b) => a.name.localeCompare(b.name)),
    stockPurchases: stockPurchases.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    cookingRecords: cookingRecords.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    recipes,
    leftovers: leftovers.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    settings,
  };
}

export async function recordStockPurchaseTransaction(params: {
  stockId: string;
  purchaseQty: number;
  totalCost: number;
  supplier?: string;
  alsoRecordExpense: boolean;
}): Promise<{ updatedStock: StockItem; purchase: StockPurchase; expense?: Expense }> {
  const db = await openDatabase();
  const stores = params.alsoRecordExpense
    ? [STORES.STOCK, STORES.STOCK_PURCHASES, STORES.EXPENSES]
    : [STORES.STOCK, STORES.STOCK_PURCHASES];

  const tx = db.transaction(stores, 'readwrite');
  const stockStore = tx.objectStore(STORES.STOCK);
  const purchaseStore = tx.objectStore(STORES.STOCK_PURCHASES);

  const existing = await reqToPromise<StockItem | undefined>(stockStore.get(params.stockId));
  if (!existing) {
    tx.abort();
    throw new Error('Stock item not found.');
  }

  const now = new Date().toISOString();
  const dateKey = getLocalDateKey();
  const qty = Math.max(0, Number(params.purchaseQty));
  const cost = Math.max(0, Number(params.totalCost));
  const unitCost = qty > 0 ? Math.round((cost / qty) * 100) / 100 : existing.costPerUnit;

  // Weighted average unit cost when adding to positive stock, else new purchase unit cost
  const prevQty = Math.max(0, existing.quantity);
  const prevVal = prevQty * (existing.costPerUnit || 0);
  const newQty = Math.round((existing.quantity + qty) * 10000) / 10000;
  const newCostPerUnit =
    cost > 0 && newQty > 0
      ? prevQty > 0 && existing.costPerUnit > 0
        ? Math.round(((prevVal + cost) / (prevQty + qty)) * 100) / 100
        : unitCost
      : existing.costPerUnit;

  const updatedStock: StockItem = {
    ...existing,
    quantity: newQty,
    costPerUnit: newCostPerUnit,
    updatedAt: now,
  };

  const purchase: StockPurchase = {
    id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    stockId: existing.id,
    stockName: existing.name,
    quantity: qty,
    unit: existing.unit,
    totalCost: cost,
    unitCost,
    supplier: params.supplier?.trim() || undefined,
    dateKey,
    createdAt: now,
  };

  stockStore.put(updatedStock);
  purchaseStore.put(purchase);

  let createdExpense: Expense | undefined;
  if (params.alsoRecordExpense && cost > 0) {
    createdExpense = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      description: `Stock Purchase: ${existing.name} (${qty} ${existing.unit})`,
      amount: cost,
      category: 'Inventory Purchase',
      dateKey,
      createdAt: now,
      updatedAt: now,
    };
    tx.objectStore(STORES.EXPENSES).put(createdExpense);
  }

  await txDone(tx);
  return { updatedStock, purchase, expense: createdExpense };
}

/**
 * Atomic transaction for confirming cooking batch:
 * - Prevents duplicate deductions using idempotencyKey check inside the same transaction.
 * - Deducts stock quantities atomically; aborts if negative stock is not explicitly permitted.
 */
export async function confirmCookingTransaction(params: {
  record: CookingRecord;
  allowNegativeOverride: boolean;
}): Promise<{ savedRecord: CookingRecord; duplicatePrevented: boolean }> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.STOCK, STORES.COOKING_RECORDS], 'readwrite');
  const stockStore = tx.objectStore(STORES.STOCK);
  const cookingStore = tx.objectStore(STORES.COOKING_RECORDS);

  const existingRecords = await reqToPromise<CookingRecord[]>(cookingStore.getAll());
  const duplicate = existingRecords.find(
    (r) => r.idempotencyKey === params.record.idempotencyKey
  );
  if (duplicate) {
    await txDone(tx);
    return { savedRecord: duplicate, duplicatePrevented: true };
  }

  for (const ing of params.record.ingredientsUsed) {
    if (ing.deductedInStockUnit <= 0) continue;
    const stockItem = await reqToPromise<StockItem | undefined>(stockStore.get(ing.stockId));
    if (!stockItem) {
      tx.abort();
      throw new Error(`Ingredient "${ing.stockName}" no longer exists in inventory.`);
    }

    const nextQty = Math.round((stockItem.quantity - ing.deductedInStockUnit) * 10000) / 10000;
    if (nextQty < 0 && !params.allowNegativeOverride) {
      tx.abort();
      throw new Error(
        `Insufficient stock for ${stockItem.name}: available ${stockItem.quantity} ${stockItem.unit}, required ${ing.deductedInStockUnit} ${stockItem.unit}.`
      );
    }

    stockStore.put({
      ...stockItem,
      quantity: nextQty,
      updatedAt: params.record.createdAt,
    });
  }

  cookingStore.put(params.record);
  await txDone(tx);
  return { savedRecord: params.record, duplicatePrevented: false };
}

export async function exportBackupPayload(): Promise<BackupPayload> {
  const data = await loadAllAppData();
  return {
    app: 'SHAH_MANAGER',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      menu: data.menu,
      orders: data.orders,
      expenses: data.expenses,
      stock: data.stock,
      stockPurchases: data.stockPurchases,
      cookingRecords: data.cookingRecords,
      recipes: data.recipes,
      leftovers: data.leftovers,
      settings: [data.settings],
    },
  };
}

export async function restoreBackupTransaction(payload: BackupPayload): Promise<void> {
  const db = await openDatabase();
  const allStoreNames = [
    STORES.MENU,
    STORES.ORDERS,
    STORES.EXPENSES,
    STORES.STOCK,
    STORES.STOCK_PURCHASES,
    STORES.COOKING_RECORDS,
    STORES.RECIPES,
    STORES.LEFTOVERS,
    STORES.SETTINGS,
  ];

  const tx = db.transaction(allStoreNames, 'readwrite');

  const putAll = (storeName: string, items: unknown[]) => {
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
  };

  putAll(STORES.MENU, payload.data.menu);
  putAll(STORES.ORDERS, payload.data.orders);
  putAll(STORES.EXPENSES, payload.data.expenses);
  putAll(STORES.STOCK, payload.data.stock);
  putAll(STORES.STOCK_PURCHASES, payload.data.stockPurchases);
  putAll(STORES.COOKING_RECORDS, payload.data.cookingRecords);
  putAll(STORES.RECIPES, payload.data.recipes);
  putAll(STORES.LEFTOVERS, payload.data.leftovers);
  putAll(
    STORES.SETTINGS,
    payload.data.settings.length > 0 ? payload.data.settings : [DEFAULT_SETTINGS]
  );

  await txDone(tx);
}

export async function saveRecipe(recipe: Recipe): Promise<void> {
  await putInStore(STORES.RECIPES, recipe);
}

export async function getRecipeByDish(dishType: DishType): Promise<Recipe | undefined> {
  const all = await getAllFromStore<Recipe>(STORES.RECIPES);
  return all.find((r) => r.id === dishType);
}

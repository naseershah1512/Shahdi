export type ThemeMode = 'light' | 'dark';

export type OrderType = 'dine-in' | 'takeaway' | 'delivery';
export type OrderStatus = 'completed' | 'cancelled';

export type StockUnit = 'kg' | 'grams' | 'litres' | 'ml' | 'pieces';
export type DishType = 'chicken_biryani' | 'shami_kabab';
export type LeftoverUnit = 'plates' | 'kg' | 'pieces';

export interface MenuItem {
  id: string;
  name: string;
  price: number;
  category: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  orderType: OrderType;
  customerName: string;
  customerPhone: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  total: number;
  status: OrderStatus;
  notes?: string;
  dateKey: string; // YYYY-MM-DD local
  createdAt: string;
  updatedAt: string;
}

export interface Expense {
  id: string;
  description: string;
  amount: number;
  category: string;
  dateKey: string; // YYYY-MM-DD local
  createdAt: string;
  updatedAt: string;
}

export interface StockItem {
  id: string;
  name: string;
  quantity: number;
  unit: StockUnit;
  minThreshold: number;
  costPerUnit: number; // Cost per 1 unit of `unit` in PKR (0 if not yet set)
  updatedAt: string;
}

export interface StockPurchase {
  id: string;
  stockId: string;
  stockName: string;
  quantity: number;
  unit: StockUnit;
  totalCost: number;
  unitCost: number;
  supplier?: string;
  dateKey: string; // YYYY-MM-DD local
  createdAt: string;
}

export interface RecipeIngredient {
  stockId: string;
  stockName: string;
  quantityPerUnit: number; // per 1 kg rice (for Chicken Biryani) OR per 1 kabab/batch unit (for Shami Kabab)
  unit: StockUnit;
}

export interface Recipe {
  id: DishType;
  dishName: string;
  baseUnitLabel: string; // e.g., "1 kg Rice" or "1 Shami Kabab"
  ingredients: RecipeIngredient[];
  updatedAt: string;
}

export interface CookingIngredientUsage {
  stockId: string;
  stockName: string;
  quantityUsed: number;
  unit: StockUnit;
  stockUnit: StockUnit;
  deductedInStockUnit: number;
  unitCostAtCooking: number;
  lineCost: number;
  costMissing: boolean;
}

export interface CookingRecord {
  id: string;
  idempotencyKey: string;
  dishType: DishType;
  dishName: string;
  batchQuantity: number;
  batchUnitLabel: string;
  ingredientsUsed: CookingIngredientUsage[];
  totalBatchCost: number;
  hasMissingCosts: boolean;
  notes?: string;
  dateKey: string; // YYYY-MM-DD local
  createdAt: string;
}

export interface LeftoverRecord {
  id: string;
  itemName: string;
  quantity: number;
  unit: LeftoverUnit;
  dateKey: string; // YYYY-MM-DD local
  notes?: string;
  createdAt: string;
}

export interface AppSettings {
  id: 'app_settings';
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  currencyCode: string;
  currencySymbol: string;
  theme: ThemeMode;
  discountsEnabled: boolean;
  receiptFooter: string;
  receiptShowPhone: boolean;
  receiptShowAddress: boolean;
  pinHash: string | null;
  updatedAt: string;
}

export interface BackupPayload {
  app: 'SHAH_MANAGER';
  schemaVersion: number;
  exportedAt: string;
  data: {
    menu: MenuItem[];
    orders: Order[];
    expenses: Expense[];
    stock: StockItem[];
    stockPurchases: StockPurchase[];
    cookingRecords: CookingRecord[];
    recipes: Recipe[];
    leftovers: LeftoverRecord[];
    settings: AppSettings[];
  };
}

export type ReportPeriod = 'daily' | 'weekly' | 'monthly';

export type NavTab =
  | 'dashboard'
  | 'orders'
  | 'menu'
  | 'expenses'
  | 'inventory'
  | 'cooking'
  | 'leftovers'
  | 'reports'
  | 'settings';

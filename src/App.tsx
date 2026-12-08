import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChefHat,
  LayoutDashboard,
  Menu as MenuIcon,
  Moon,
  Package,
  Plus,
  Receipt,
  Settings as SettingsIcon,
  Sun,
  UtensilsCrossed,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  BackupPayload,
  CookingRecord,
  Expense,
  LeftoverRecord,
  MenuItem,
  NavTab,
  Order,
  Recipe,
  StockItem,
  StockPurchase,
} from './types';
import {
  confirmCookingTransaction,
  DEFAULT_SETTINGS,
  deleteFromStore,
  loadAllAppData,
  putInStore,
  recordStockPurchaseTransaction,
  restoreBackupTransaction,
  saveRecipe,
  STORES,
} from './db/indexedDb';
import { DashboardView } from './components/DashboardView';
import { OrdersView } from './components/OrdersView';
import { MenuView } from './components/MenuView';
import { ExpensesView } from './components/ExpensesView';
import { InventoryView } from './components/InventoryView';
import { CookingView } from './components/CookingView';
import { LeftoversView } from './components/LeftoversView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { PinLockScreen } from './components/PinLockScreen';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ToastContainer, type ToastMessage } from './components/Toast';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders & POS', icon: Receipt },
  { id: 'menu', label: 'Menu', icon: BookOpen },
  { id: 'expenses', label: 'Expenses', icon: Wallet },
  { id: 'inventory', label: 'Stock & Inventory', icon: Package },
  { id: 'cooking', label: 'Daily Cooking', icon: ChefHat },
  { id: 'leftovers', label: 'Leftovers', icon: UtensilsCrossed },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [purchases, setPurchases] = useState<StockPurchase[]>([]);
  const [cookingRecords, setCookingRecords] = useState<CookingRecord[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [leftovers, setLeftovers] = useState<LeftoverRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [unlocked, setUnlocked] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const data = await loadAllAppData();
      setMenu(data.menu);
      setOrders(data.orders);
      setExpenses(data.expenses);
      setStock(data.stock);
      setPurchases(data.stockPurchases);
      setCookingRecords(data.cookingRecords);
      setRecipes(data.recipes);
      setLeftovers(data.leftovers);
      setSettings(data.settings);
      if (!data.settings.pinHash) {
        setUnlocked(true);
      }
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to initialize local database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  // Apply light/dark theme class cleanly on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', settings.theme === 'dark' ? '#09100d' : '#14532d');
    }
  }, [settings.theme]);

  // Database handlers
  const handleCreateOrder = async (order: Order) => {
    await putInStore(STORES.ORDERS, order);
    setOrders((prev) => [order, ...prev]);
  };

  const handleUpdateOrderStatus = async (order: Order, nextStatus: 'completed' | 'cancelled') => {
    const updated: Order = {
      ...order,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    await putInStore(STORES.ORDERS, updated);
    setOrders((prev) => prev.map((o) => (o.id === order.id ? updated : o)));
    notify('info', `Order ${order.orderNumber} marked as ${nextStatus}.`);
  };

  const handleSaveMenuItem = async (item: MenuItem) => {
    await putInStore(STORES.MENU, item);
    setMenu((prev) => {
      const exists = prev.some((m) => m.id === item.id);
      return exists ? prev.map((m) => (m.id === item.id ? item : m)) : [...prev, item];
    });
  };

  const handleDeleteMenuItem = async (id: string) => {
    await deleteFromStore(STORES.MENU, id);
    setMenu((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSaveExpense = async (expense: Expense) => {
    await putInStore(STORES.EXPENSES, expense);
    setExpenses((prev) => {
      const exists = prev.some((e) => e.id === expense.id);
      return exists
        ? prev.map((e) => (e.id === expense.id ? expense : e))
        : [expense, ...prev];
    });
  };

  const handleDeleteExpense = async (id: string) => {
    await deleteFromStore(STORES.EXPENSES, id);
    setExpenses((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSaveStockItem = async (item: StockItem) => {
    await putInStore(STORES.STOCK, item);
    setStock((prev) => {
      const exists = prev.some((s) => s.id === item.id);
      const next = exists ? prev.map((s) => (s.id === item.id ? item : s)) : [...prev, item];
      return next.sort((a, b) => a.name.localeCompare(b.name));
    });
  };

  const handleDeleteStockItem = async (id: string) => {
    await deleteFromStore(STORES.STOCK, id);
    setStock((prev) => prev.filter((s) => s.id !== id));
  };

  const handleRecordPurchase = async (params: {
    stockId: string;
    purchaseQty: number;
    totalCost: number;
    supplier?: string;
    alsoRecordExpense: boolean;
  }) => {
    const res = await recordStockPurchaseTransaction(params);
    setStock((prev) =>
      prev.map((s) => (s.id === res.updatedStock.id ? res.updatedStock : s))
    );
    setPurchases((prev) => [res.purchase, ...prev]);
    if (res.expense) {
      setExpenses((prev) => [res.expense!, ...prev]);
    }
  };

  const handleSaveRecipe = async (recipe: Recipe) => {
    await saveRecipe(recipe);
    setRecipes((prev) => {
      const exists = prev.some((r) => r.id === recipe.id);
      return exists ? prev.map((r) => (r.id === recipe.id ? recipe : r)) : [...prev, recipe];
    });
  };

  const handleConfirmCooking = async (params: {
    record: CookingRecord;
    allowNegativeOverride: boolean;
  }) => {
    const res = await confirmCookingTransaction(params);
    await refreshData();
    return { duplicatePrevented: res.duplicatePrevented };
  };

  const handleSaveLeftover = async (record: LeftoverRecord) => {
    await putInStore(STORES.LEFTOVERS, record);
    setLeftovers((prev) => [record, ...prev]);
  };

  const handleDeleteLeftover = async (id: string) => {
    await deleteFromStore(STORES.LEFTOVERS, id);
    setLeftovers((prev) => prev.filter((l) => l.id !== id));
  };

  const handleSaveSettings = async (next: AppSettings) => {
    await putInStore(STORES.SETTINGS, next);
    setSettings(next);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    try {
      await restoreBackupTransaction(payload);
      await refreshData();
      notify('success', 'Backup restored successfully. All records updated.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Backup restore failed.');
    }
  };

  const toggleQuickTheme = async () => {
    await handleSaveSettings({
      ...settings,
      theme: settings.theme === 'light' ? 'dark' : 'light',
      updatedAt: new Date().toISOString(),
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-[#09100d] p-6">
        <div className="w-10 h-10 rounded-full border-4 border-[#14532d] border-t-transparent animate-spin" />
        <p className="mt-4 text-sm font-medium text-slate-600 dark:text-slate-300">
          Loading SHAH MANAGER database...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09100d] p-6">
        <div className="max-w-md rounded-xl bg-white dark:bg-[#131d18] border border-red-200 dark:border-red-900 p-6 text-center space-y-3">
          <h1 className="text-lg font-bold text-red-700 dark:text-red-400">
            Database Error
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{loadError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-4 rounded-lg bg-[#14532d] text-white text-sm font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (settings.pinHash && !unlocked) {
    return (
      <PinLockScreen
        businessName={settings.businessName}
        tagline={settings.tagline}
        expectedHash={settings.pinHash}
        onUnlock={() => setUnlocked(true)}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const todayLabel = new Date().toLocaleDateString('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  const navigateTo = (tab: NavTab) => {
    setActiveTab(tab);
    setMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09100d] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white dark:bg-[#0f1814] border-r border-slate-200 dark:border-emerald-950">
        <div className="p-5 border-b border-slate-200 dark:border-emerald-950 flex items-center gap-3">
          <img
            src="/pwa-192x192.png"
            alt="Shah di Biryani emblem"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-xl shrink-0 object-cover"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[#14532d] dark:text-emerald-400 truncate">
              SHAH MANAGER
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {settings.businessName}
            </div>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full min-h-[42px] px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#14532d] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-emerald-950 space-y-2">
          <button
            type="button"
            onClick={toggleQuickTheme}
            className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-slate-200 dark:border-emerald-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Light Theme</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" />
                <span>Dark Theme</span>
              </>
            )}
          </button>
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-12 lg:h-14 bg-white/95 dark:bg-[#0f1814]/95 backdrop-blur border-b border-slate-200 dark:border-emerald-950 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="Shah di Biryani"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg lg:hidden shrink-0"
            />
            <h1 className="text-base lg:text-lg font-bold text-slate-900 dark:text-white truncate">
              {currentNav.label}
            </h1>
            <span className="hidden sm:inline text-xs text-slate-400" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {todayLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <OfflineIndicator />
            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label="Toggle light or dark theme"
              className="lg:hidden min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-emerald-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
            {activeTab !== 'orders' && (
              <button
                type="button"
                onClick={() => navigateTo('orders')}
                className="min-h-[38px] lg:min-h-[40px] px-3 lg:px-4 rounded-lg bg-[#14532d] text-white text-xs lg:text-sm font-semibold hover:bg-[#166534] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>New Order</span>
              </button>
            )}
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              orders={orders}
              expenses={expenses}
              cookingRecords={cookingRecords}
              leftovers={leftovers}
              stock={stock}
              settings={settings}
              onNavigate={navigateTo}
            />
          )}
          {activeTab === 'orders' && (
            <OrdersView
              menu={menu}
              orders={orders}
              settings={settings}
              onCreateOrder={handleCreateOrder}
              onUpdateOrderStatus={handleUpdateOrderStatus}
              onNotify={notify}
            />
          )}
          {activeTab === 'menu' && (
            <MenuView
              menu={menu}
              settings={settings}
              onSaveMenuItem={handleSaveMenuItem}
              onDeleteMenuItem={handleDeleteMenuItem}
              onNotify={notify}
            />
          )}
          {activeTab === 'expenses' && (
            <ExpensesView
              expenses={expenses}
              settings={settings}
              onSaveExpense={handleSaveExpense}
              onDeleteExpense={handleDeleteExpense}
              onNotify={notify}
            />
          )}
          {activeTab === 'inventory' && (
            <InventoryView
              stock={stock}
              purchases={purchases}
              settings={settings}
              onSaveStockItem={handleSaveStockItem}
              onDeleteStockItem={handleDeleteStockItem}
              onRecordPurchase={handleRecordPurchase}
              onNotify={notify}
            />
          )}
          {activeTab === 'cooking' && (
            <CookingView
              recipes={recipes}
              stock={stock}
              cookingRecords={cookingRecords}
              settings={settings}
              onSaveRecipe={handleSaveRecipe}
              onConfirmCooking={handleConfirmCooking}
              onNotify={notify}
            />
          )}
          {activeTab === 'leftovers' && (
            <LeftoversView
              leftovers={leftovers}
              onSaveLeftover={handleSaveLeftover}
              onDeleteLeftover={handleDeleteLeftover}
              onNotify={notify}
            />
          )}
          {activeTab === 'reports' && (
            <ReportsView
              orders={orders}
              expenses={expenses}
              cookingRecords={cookingRecords}
              stock={stock}
              leftovers={leftovers}
              settings={settings}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onRestoreBackup={handleRestoreBackup}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation (compact 56px height to respect 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-[#0f1814]/95 backdrop-blur border-t border-slate-200 dark:border-emerald-950 grid grid-cols-5 items-center"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
            { id: 'orders', label: 'Orders', icon: Receipt },
            { id: 'cooking', label: 'Cook', icon: ChefHat },
            { id: 'inventory', label: 'Stock', icon: Package },
          ] as Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                active
                  ? 'text-[#14532d] dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen(true)}
          className={`h-full flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
            ['menu', 'expenses', 'leftovers', 'reports', 'settings'].includes(activeTab)
              ? 'text-[#14532d] dark:text-emerald-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <MenuIcon className="w-5 h-5" />
          <span className="text-[10px] leading-none">More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {mobileMoreOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 bg-black/50 flex items-end">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More sections"
            className="w-full rounded-t-2xl bg-white dark:bg-[#131d18] border-t border-slate-200 dark:border-emerald-950 p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="text-base font-bold text-slate-900 dark:text-white">
                SHAH MANAGER Menu
              </div>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {NAV_ITEMS.filter((i) =>
                ['menu', 'expenses', 'leftovers', 'reports', 'settings'].includes(i.id)
              ).map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`min-h-[48px] px-3 rounded-xl border text-sm font-medium flex items-center gap-2.5 cursor-pointer ${
                      activeTab === item.id
                        ? 'bg-[#14532d] text-white border-[#14532d]'
                        : 'border-slate-200 dark:border-emerald-950 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2">
              <PWAInstallButton />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

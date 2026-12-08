import React, { useMemo, useState } from 'react';
import {
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
  XCircle,
  CheckCircle2,
} from 'lucide-react';
import type { AppSettings, MenuItem, Order, OrderType } from '../types';
import {
  calculateOrderTotals,
  formatCurrency,
  formatDateTime,
  getLocalDateKey,
} from '../utils/calculations';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { ConfirmDialog } from './ConfirmDialog';

interface OrdersViewProps {
  menu: MenuItem[];
  orders: Order[];
  settings: AppSettings;
  onCreateOrder: (order: Order) => Promise<void>;
  onUpdateOrderStatus: (order: Order, nextStatus: 'completed' | 'cancelled') => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  menu,
  orders,
  settings,
  onCreateOrder,
  onUpdateOrderStatus,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'pos' | 'history'>('pos');
  const [orderType, setOrderType] = useState<OrderType>('dine-in');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  // History state
  const [historyFilter, setHistoryFilter] = useState<'today' | 'previous' | 'all'>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);

  const activeMenu = useMemo(
    () => menu.filter((m) => m.active),
    [menu]
  );

  const cartTotals = useMemo(() => {
    const selected = activeMenu
      .filter((m) => (quantities[m.id] || 0) > 0)
      .map((m) => ({
        menuItemId: m.id,
        name: m.name,
        unitPrice: m.price,
        quantity: quantities[m.id] || 0,
      }));
    return calculateOrderTotals(
      selected,
      Number(discountInput) || 0,
      settings.discountsEnabled
    );
  }, [activeMenu, quantities, discountInput, settings.discountsEnabled]);

  const adjustQty = (menuId: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[menuId] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: next };
    });
  };

  const clearCart = () => {
    setQuantities({});
    setCustomerName('');
    setCustomerPhone('');
    setDiscountInput('0');
  };

  const handlePlaceOrder = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (cartTotals.items.length === 0) {
      onNotify('error', 'Please add at least one menu item to the order.');
      return;
    }
    if (submitting) return;
    setSubmitting(true);

    try {
      const now = new Date();
      const dateKey = getLocalDateKey(now);
      const todaysCount = orders.filter((o) => o.dateKey === dateKey).length + 1;
      const orderNumber = `SB-${dateKey.replace(/-/g, '').slice(2)}-${String(todaysCount).padStart(3, '0')}`;

      const newOrder: Order = {
        id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        orderNumber,
        orderType,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        items: cartTotals.items,
        subtotal: cartTotals.subtotal,
        discountAmount: cartTotals.discountAmount,
        total: cartTotals.total,
        status: 'completed',
        dateKey,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };

      await onCreateOrder(newOrder);
      clearCart();
      setReceiptOrder(newOrder);
      onNotify('success', `Order ${orderNumber} completed (${formatCurrency(newOrder.total, settings.currencySymbol)}).`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to save order.');
    } finally {
      setSubmitting(false);
    }
  };

  const todayKey = getLocalDateKey();
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (historyFilter === 'today' && o.dateKey !== todayKey) return false;
      if (historyFilter === 'previous' && o.dateKey === todayKey) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.orderType.toLowerCase().includes(q) ||
        o.items.some((item) => item.name.toLowerCase().includes(q))
      );
    });
  }, [orders, historyFilter, searchQuery, todayKey]);

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-slate-200/70 dark:bg-[#131d18] p-1 border border-slate-200 dark:border-emerald-950">
          <button
            type="button"
            onClick={() => setSubTab('pos')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'pos'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            New Order (POS)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'history'
                ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Order History ({orders.length})
          </button>
        </div>
      </div>

      {subTab === 'pos' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Menu Selection */}
          <div className="lg:col-span-7 space-y-5">
            {/* Order Type & Customer Details */}
            <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
              <div>
                <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Order Type
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['dine-in', 'takeaway', 'delivery'] as OrderType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setOrderType(type)}
                      className={`min-h-[44px] rounded-lg border text-sm font-semibold capitalize transition-colors cursor-pointer ${
                        orderType === type
                          ? 'bg-[#14532d] text-white border-[#14532d]'
                          : 'bg-slate-50 dark:bg-[#0d1612] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-emerald-950 hover:bg-slate-100 dark:hover:bg-emerald-950/50'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="order-customer-name"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Customer Name (Optional)
                  </label>
                  <input
                    id="order-customer-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Walk-in customer"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14532d]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="order-customer-phone"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1"
                  >
                    Phone Number {orderType === 'delivery' ? '(Recommended)' : '(Optional)'}
                  </label>
                  <input
                    id="order-customer-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="03xx-xxxxxxx"
                    className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14532d]"
                  />
                </div>
              </div>
            </div>

            {cartTotals.items.length > 0 && (
              <div className="lg:hidden rounded-xl bg-[#14532d] text-white p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs text-emerald-100">
                    {cartTotals.items.reduce((s, i) => s + i.quantity, 0)} items selected
                  </div>
                  <div className="text-base font-bold tabular-nums">
                    {formatCurrency(cartTotals.total, settings.currencySymbol)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handlePlaceOrder()}
                  disabled={submitting}
                  className="min-h-[44px] px-4 rounded-lg bg-white text-[#14532d] text-xs font-bold hover:bg-emerald-50 shrink-0 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Complete Order'}
                </button>
              </div>
            )}

            {/* Menu Grid */}
            <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Active Menu Items
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Tap + to add quickly
                </span>
              </div>

              {activeMenu.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  No active menu items available. Enable or add items in Menu Management.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeMenu.map((item) => {
                    const qty = quantities[item.id] || 0;
                    return (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                          qty > 0
                            ? 'border-[#14532d] bg-emerald-50/50 dark:bg-emerald-950/30 dark:border-emerald-700'
                            : 'border-slate-200 dark:border-emerald-950 bg-slate-50/60 dark:bg-[#0d1612]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {item.category} · {formatCurrency(item.price, settings.currencySymbol)}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => adjustQty(item.id, -1)}
                            disabled={qty === 0}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="min-w-[44px] min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#131d18] flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-emerald-950 cursor-pointer"
                          >
                            <Minus className="w-4 h-4" />
                          </button>
                          <span
                            aria-label={`${item.name} quantity`}
                            className="w-8 text-center text-sm font-bold text-slate-900 dark:text-white tabular-nums"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustQty(item.id, 1)}
                            aria-label={`Increase ${item.name} quantity`}
                            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#14532d] text-white flex items-center justify-center hover:bg-[#166534] active:scale-95 transition cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Current Order Summary */}
          <form
            onSubmit={handlePlaceOrder}
            className="lg:col-span-5 rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 lg:sticky lg:top-20"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-emerald-950">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#14532d] dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Current Order
                </h2>
              </div>
              {cartTotals.items.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {cartTotals.items.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                Select menu items on the left to start an order.
              </div>
            ) : (
              <div className="mt-4 space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {cartTotals.items.map((item) => (
                  <div
                    key={item.menuItemId}
                    className="flex items-center justify-between gap-2 py-2 border-b border-slate-100 dark:border-emerald-950/60"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {item.quantity} x {formatCurrency(item.unitPrice, settings.currencySymbol)}
                      </div>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums shrink-0">
                      {formatCurrency(item.lineTotal, settings.currencySymbol)}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-emerald-950 space-y-2.5">
              <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                <span>Subtotal</span>
                <span>{formatCurrency(cartTotals.subtotal, settings.currencySymbol)}</span>
              </div>

              {settings.discountsEnabled && (
                <div className="flex items-center justify-between gap-3 text-sm">
                  <label
                    htmlFor="order-discount-input"
                    className="text-slate-600 dark:text-slate-300"
                  >
                    Discount ({settings.currencySymbol})
                  </label>
                  <input
                    id="order-discount-input"
                    type="number"
                    min="0"
                    step="1"
                    value={discountInput}
                    onChange={(e) => setDiscountInput(e.target.value)}
                    className="w-28 min-h-[38px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-2.5 text-right text-sm tabular-nums text-slate-900 dark:text-white"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-lg font-bold text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-emerald-950/60 tabular-nums">
                <span>Total Payable</span>
                <span className="text-[#14532d] dark:text-emerald-400">
                  {formatCurrency(cartTotals.total, settings.currencySymbol)}
                </span>
              </div>

              <button
                type="submit"
                disabled={cartTotals.items.length === 0 || submitting}
                className="mt-3 w-full min-h-[48px] rounded-xl bg-[#14532d] text-white font-semibold text-sm hover:bg-[#166534] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {submitting ? 'Saving Order...' : 'Complete Order & Print Receipt'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Order History */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4">
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-[#0b120f] p-1">
              {(['today', 'previous', 'all'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setHistoryFilter(filter)}
                  className={`min-h-[38px] px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    historyFilter === filter
                      ? 'bg-white dark:bg-[#14532d] text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {filter === 'today' ? "Today's Orders" : filter === 'previous' ? 'Previous' : 'All Orders'}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search order #, customer, item..."
                aria-label="Search orders"
                className="w-full min-h-[42px] pl-9 pr-3 rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#14532d]"
              />
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No orders found for the selected filter.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-bold text-slate-900 dark:text-white font-mono-tabular">
                        {order.orderNumber}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="capitalize font-medium text-slate-700 dark:text-slate-200">
                        {order.orderType}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          order.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {order.status === 'completed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5" />
                        )}
                        <span className="capitalize">{order.status}</span>
                      </span>
                    </div>

                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(order.createdAt)}
                      {order.customerName ? ` · ${order.customerName}` : ''}
                      {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                    </div>

                    <div className="text-sm text-slate-700 dark:text-slate-200 pt-1">
                      {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 shrink-0">
                    <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatCurrency(order.total, settings.currencySymbol)}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(order)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-emerald-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Receipt</span>
                      </button>

                      {order.status === 'completed' ? (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(order)}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          Cancel Order
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order, 'completed')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                        >
                          Restore
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <ThermalReceiptModal
        order={receiptOrder}
        settings={settings}
        onClose={() => setReceiptOrder(null)}
      />

      <ConfirmDialog
        open={!!cancelTarget}
        title="Cancel this order?"
        message={
          cancelTarget
            ? `Order ${cancelTarget.orderNumber} (${formatCurrency(cancelTarget.total, settings.currencySymbol)}) will be marked as cancelled and excluded from sales totals.`
            : ''
        }
        confirmLabel="Yes, Cancel Order"
        destructive
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (!cancelTarget) return;
          const target = cancelTarget;
          setCancelTarget(null);
          await onUpdateOrderStatus(target, 'cancelled');
        }}
      />
    </div>
  );
};

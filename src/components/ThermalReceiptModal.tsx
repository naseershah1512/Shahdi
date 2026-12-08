import React from 'react';
import { Printer, X } from 'lucide-react';
import type { AppSettings, Order } from '../types';
import { formatCurrency, formatDateTime } from '../utils/calculations';

interface ThermalReceiptModalProps {
  order: Order | null;
  settings: AppSettings;
  onClose: () => void;
}

export const ThermalReceiptModal: React.FC<ThermalReceiptModalProps> = ({
  order,
  settings,
  onClose,
}) => {
  if (!order) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="w-full max-w-sm rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 shadow-2xl overflow-hidden">
        <div className="no-print flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-emerald-950">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            80mm Thermal Receipt
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt preview"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-slate-100 dark:bg-[#0b120f] flex justify-center">
          <div
            id="thermal-receipt-printable"
            className="w-[76mm] max-w-full bg-white text-black p-4 border border-slate-300 shadow-sm font-mono text-[12px] leading-snug"
          >
            <div className="text-center border-b border-dashed border-black pb-2">
              <div className="text-base font-bold uppercase tracking-wide">
                {settings.businessName}
              </div>
              <div className="text-[11px]">{settings.tagline}</div>
              {settings.receiptShowAddress && settings.address && (
                <div className="text-[10px] mt-0.5">{settings.address}</div>
              )}
              {settings.receiptShowPhone && settings.phone && (
                <div className="text-[10px]">Tel: {settings.phone}</div>
              )}
            </div>

            <div className="py-2 border-b border-dashed border-black space-y-0.5 text-[11px]">
              <div className="flex justify-between">
                <span>Order #:</span>
                <span className="font-bold">{order.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span>Type:</span>
                <span className="uppercase font-semibold">{order.orderType}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{formatDateTime(order.createdAt)}</span>
              </div>
              {order.customerName && (
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span>{order.customerName}</span>
                </div>
              )}
              {order.customerPhone && (
                <div className="flex justify-between">
                  <span>Phone:</span>
                  <span>{order.customerPhone}</span>
                </div>
              )}
              {order.status === 'cancelled' && (
                <div className="text-center font-bold border border-black py-0.5 mt-1">
                  ** CANCELLED ORDER **
                </div>
              )}
            </div>

            <div className="py-2 border-b border-dashed border-black">
              <div className="flex justify-between font-bold text-[11px] pb-1 border-b border-dotted border-black/50">
                <span>Item</span>
                <span>Qty x Rate = Amt</span>
              </div>
              <div className="mt-1 space-y-1.5">
                {order.items.map((item) => (
                  <div key={item.menuItemId}>
                    <div className="font-semibold">{item.name}</div>
                    <div className="flex justify-between text-[11px] tabular-nums">
                      <span>
                        {item.quantity} x {item.unitPrice}
                      </span>
                      <span className="font-semibold">
                        {formatCurrency(item.lineTotal, settings.currencySymbol)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="py-2 space-y-1 tabular-nums">
              <div className="flex justify-between text-[11px]">
                <span>Subtotal</span>
                <span>{formatCurrency(order.subtotal, settings.currencySymbol)}</span>
              </div>
              {order.discountAmount > 0 && (
                <div className="flex justify-between text-[11px]">
                  <span>Discount</span>
                  <span>-{formatCurrency(order.discountAmount, settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold border-t border-black pt-1">
                <span>TOTAL</span>
                <span>{formatCurrency(order.total, settings.currencySymbol)}</span>
              </div>
            </div>

            {settings.receiptFooter && (
              <div className="mt-2 pt-2 border-t border-dashed border-black text-center text-[10px]">
                {settings.receiptFooter}
              </div>
            )}
          </div>
        </div>

        <div className="no-print flex items-center gap-3 p-4 border-t border-slate-200 dark:border-emerald-950">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Receipt</span>
          </button>
        </div>
      </div>
    </div>
  );
};

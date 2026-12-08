import React, { useState } from 'react';
import { Edit2, Plus, Trash2, Check, X } from 'lucide-react';
import type { AppSettings, MenuItem } from '../types';
import { formatCurrency } from '../utils/calculations';
import { ConfirmDialog } from './ConfirmDialog';

interface MenuViewProps {
  menu: MenuItem[];
  settings: AppSettings;
  onSaveMenuItem: (item: MenuItem) => Promise<void>;
  onDeleteMenuItem: (id: string) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const MenuView: React.FC<MenuViewProps> = ({
  menu,
  settings,
  onSaveMenuItem,
  onDeleteMenuItem,
  onNotify,
}) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Main');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    const numPrice = Number(price);
    if (!trimmed) {
      onNotify('error', 'Please enter an item name.');
      return;
    }
    if (!Number.isFinite(numPrice) || numPrice < 0) {
      onNotify('error', 'Please enter a valid price in PKR.');
      return;
    }

    const now = new Date().toISOString();
    const newItem: MenuItem = {
      id: `menu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      price: Math.round(numPrice * 100) / 100,
      category: category.trim() || 'Main',
      active: true,
      createdAt: now,
      updatedAt: now,
    };

    await onSaveMenuItem(newItem);
    setName('');
    setPrice('');
    onNotify('success', `Added "${trimmed}" to menu.`);
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditPrice(String(item.price));
    setEditCategory(item.category);
  };

  const saveEdit = async (item: MenuItem) => {
    const trimmed = editName.trim();
    const numPrice = Number(editPrice);
    if (!trimmed || !Number.isFinite(numPrice) || numPrice < 0) {
      onNotify('error', 'Enter a valid name and non-negative price.');
      return;
    }

    await onSaveMenuItem({
      ...item,
      name: trimmed,
      price: Math.round(numPrice * 100) / 100,
      category: editCategory.trim() || 'Main',
      updatedAt: new Date().toISOString(),
    });
    setEditingId(null);
    onNotify('success', `Updated "${trimmed}".`);
  };

  const toggleActive = async (item: MenuItem) => {
    await onSaveMenuItem({
      ...item,
      active: !item.active,
      updatedAt: new Date().toISOString(),
    });
    onNotify(
      'info',
      `${item.name} is now ${!item.active ? 'active in POS' : 'deactivated'}.`
    );
  };

  return (
    <div className="space-y-6">
      {/* Add Menu Item Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
          Add New Menu Item
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label htmlFor="menu-name-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Item Name
            </label>
            <input
              id="menu-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Special Beef Biryani"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="menu-price-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Price ({settings.currencySymbol})
            </label>
            <input
              id="menu-price-input"
              type="number"
              min="0"
              step="1"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="300"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="menu-category-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Category
            </label>
            <select
              id="menu-category-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            >
              <option value="Main">Main</option>
              <option value="Sides">Sides</option>
              <option value="Beverages">Beverages</option>
              <option value="Deals">Deals</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Item</span>
            </button>
          </div>
        </div>
      </form>

      {/* Menu Table */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-emerald-950 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Menu Items ({menu.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Changes sync immediately to Order POS
          </span>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
          {menu.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      aria-label="Edit item name"
                      className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
                    />
                    <input
                      type="number"
                      min="0"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      aria-label="Edit item price"
                      className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      aria-label="Edit item category"
                      className="min-h-[40px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                ) : (
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          item.active
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-400 line-through'
                        }`}
                      >
                        {item.name}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {item.category}
                      </span>
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-[#14532d] dark:text-emerald-400 tabular-nums">
                      {formatCurrency(item.price, settings.currencySymbol)}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={() => saveEdit(item)}
                        aria-label={`Save ${item.name}`}
                        className="min-h-[40px] px-3 rounded-lg bg-[#14532d] text-white text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                        className="min-h-[40px] px-3 rounded-lg border border-slate-300 dark:border-emerald-900 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                        <span>Cancel</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleActive(item)}
                        className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                          item.active
                            ? 'border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.active ? 'Active' : 'Inactive'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        aria-label={`Edit ${item.name}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-emerald-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.name}`}
                        className="min-h-[40px] min-w-[40px] rounded-lg border border-red-200 dark:border-red-900/60 flex items-center justify-center text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete menu item?"
        message={
          deleteTarget
            ? `Remove "${deleteTarget.name}" from your menu? Past orders containing this item will keep their historical records.`
            : ''
        }
        confirmLabel="Delete Item"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const target = deleteTarget;
          setDeleteTarget(null);
          await onDeleteMenuItem(target.id);
          onNotify('success', `Deleted "${target.name}".`);
        }}
      />
    </div>
  );
};

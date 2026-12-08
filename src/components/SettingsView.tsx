import React, { useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  Lock,
  Moon,
  Save,
  ShieldAlert,
  Sun,
  Upload,
} from 'lucide-react';
import type { AppSettings, BackupPayload } from '../types';
import { hashPin, validateBackupPayload } from '../utils/calculations';
import { exportBackupPayload } from '../db/indexedDb';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onRestoreBackup: (payload: BackupPayload) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRestoreBackup,
  onNotify,
}) => {
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [address, setAddress] = useState(settings.address);
  const [phone, setPhone] = useState(settings.phone);
  const [currencyCode, setCurrencyCode] = useState(settings.currencyCode);
  const [currencySymbol, setCurrencySymbol] = useState(settings.currencySymbol);
  const [discountsEnabled, setDiscountsEnabled] = useState(settings.discountsEnabled);
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter);
  const [receiptShowAddress, setReceiptShowAddress] = useState(settings.receiptShowAddress);
  const [receiptShowPhone, setReceiptShowPhone] = useState(settings.receiptShowPhone);

  // PIN states
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showRemovePinConfirm, setShowRemovePinConfirm] = useState(false);

  // Backup restore states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      onNotify('error', 'Business name cannot be empty.');
      return;
    }

    await onSaveSettings({
      ...settings,
      businessName: businessName.trim(),
      tagline: tagline.trim(),
      address: address.trim(),
      phone: phone.trim(),
      currencyCode: currencyCode.trim() || 'PKR',
      currencySymbol: currencySymbol.trim() || 'Rs.',
      discountsEnabled,
      receiptFooter: receiptFooter.trim(),
      receiptShowAddress,
      receiptShowPhone,
      updatedAt: new Date().toISOString(),
    });
    onNotify('success', 'Business and receipt settings saved.');
  };

  const handleToggleTheme = async () => {
    const nextTheme = settings.theme === 'light' ? 'dark' : 'light';
    await onSaveSettings({
      ...settings,
      theme: nextTheme,
      updatedAt: new Date().toISOString(),
    });
    onNotify('info', `Switched to ${nextTheme} theme.`);
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newPin)) {
      onNotify('error', 'PIN must be exactly 4 digits (0-9).');
      return;
    }
    if (newPin !== confirmPin) {
      onNotify('error', 'PIN and confirmation PIN do not match.');
      return;
    }
    const digest = await hashPin(newPin);
    await onSaveSettings({
      ...settings,
      pinHash: digest,
      updatedAt: new Date().toISOString(),
    });
    setNewPin('');
    setConfirmPin('');
    onNotify('success', '4-digit PIN lock enabled.');
  };

  const handleDownloadBackup = async () => {
    try {
      const payload = await exportBackupPayload();
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shah-manager-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('success', 'Backup JSON downloaded to your device.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to export backup.');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const check = validateBackupPayload(parsed);
      if (!check.valid) {
        onNotify('error', check.error);
        return;
      }
      setPendingRestore(check.payload);
    } catch {
      onNotify('error', 'Selected file is not valid JSON or is corrupted.');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Theme & PWA Quick Controls */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Appearance &amp; Device Installation
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Switch between light and dark mode or install SHAH MANAGER on your phone.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center gap-2 cursor-pointer"
          >
            {settings.theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Switch to Light Mode</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4" />
                <span>Switch to Dark Mode</span>
              </>
            )}
          </button>

          <PWAInstallButton compact />
        </div>
      </div>

      {/* Business, Currency & Receipt Settings */}
      <form
        onSubmit={handleSaveGeneral}
        className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Business, Currency &amp; Receipt Settings
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-biz-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Business Name
            </label>
            <input
              id="set-biz-name"
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="set-biz-tagline" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Tagline
            </label>
            <input
              id="set-biz-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="set-biz-address" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Business Address
            </label>
            <input
              id="set-biz-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="set-biz-phone" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Phone Number
            </label>
            <input
              id="set-biz-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03xx-xxxxxxx"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="set-curr-code" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Currency Code
            </label>
            <input
              id="set-curr-code"
              type="text"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="set-curr-symbol" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Currency Symbol
            </label>
            <input
              id="set-curr-symbol"
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-receipt-footer" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
            80mm Receipt Footer Message
          </label>
          <input
            id="set-receipt-footer"
            type="text"
            value={receiptFooter}
            onChange={(e) => setReceiptFooter(e.target.value)}
            className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap gap-6 pt-1 text-sm text-slate-700 dark:text-slate-200">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={receiptShowAddress}
              onChange={(e) => setReceiptShowAddress(e.target.checked)}
              className="w-4 h-4 accent-[#14532d]"
            />
            <span>Show address on receipt</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={receiptShowPhone}
              onChange={(e) => setReceiptShowPhone(e.target.checked)}
              className="w-4 h-4 accent-[#14532d]"
            />
            <span>Show phone on receipt</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={discountsEnabled}
              onChange={(e) => setDiscountsEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#14532d]"
            />
            <span>Enable order discounts in POS</span>
          </label>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="min-h-[44px] px-5 py-2 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Settings</span>
          </button>
        </div>
      </form>

      {/* PIN Security */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
            <span>4-Digit App Lock PIN</span>
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {settings.pinHash ? 'PIN Active' : 'Not Set'}
          </span>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-[#0d1612] border border-slate-200 dark:border-emerald-950 p-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Local Storage Security Notice:</strong> The PIN prevents casual access when opening the app on your phone. Your database is stored locally in the browser&apos;s IndexedDB and is <strong>not encrypted</strong>; anyone with device developer tools or direct filesystem access could read local browser storage. Keep regular JSON backups safely.
          </div>
        </div>

        <form onSubmit={handleSetPin} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="pin-new-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {settings.pinHash ? 'New 4-Digit PIN' : 'Set 4-Digit PIN'}
            </label>
            <input
              id="pin-new-input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <label htmlFor="pin-confirm-input" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Confirm 4-Digit PIN
            </label>
            <input
              id="pin-confirm-input"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full min-h-[44px] rounded-lg border border-slate-300 dark:border-emerald-900 bg-white dark:bg-[#0b120f] px-3 text-sm tabular-nums text-slate-900 dark:text-white"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 min-h-[44px] rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              {settings.pinHash ? 'Change PIN' : 'Enable PIN'}
            </button>
            {settings.pinHash && (
              <button
                type="button"
                onClick={() => setShowRemovePinConfirm(true)}
                className="min-h-[44px] px-3 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Backup & Restore */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Backup &amp; Restore Database
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Export all menu items, orders, expenses, stock, purchases, recipes, cooking logs, leftovers, and settings into a single JSON file.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[#14532d] text-white text-sm font-medium hover:bg-[#166534] inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 dark:border-emerald-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/60 inline-flex items-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Restore from JSON File</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>
      </div>

      {/* Built-in Documentation & Deployment Guide */}
      <div className="rounded-xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-4 sm:p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#14532d] dark:text-emerald-400" />
          <span>Installation, Hosting &amp; Android APK Guide</span>
        </h2>

        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div>
            <strong className="text-slate-900 dark:text-white">1. Install on Android (Chrome PWA):</strong> Open the hosted HTTPS URL in Google Chrome on Android, tap &ldquo;Install App&rdquo; (or Chrome menu &#8942; &rarr; Install app). It works completely offline afterwards.
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">2. Hosting on GitHub Pages / Static Host:</strong> Run <code className="font-mono">npm install &amp;&amp; npm run build</code> and upload the contents of <code className="font-mono">dist/</code> to your GitHub Pages branch (or static host). Ensure HTTPS is enabled for Service Worker &amp; IndexedDB persistence.
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">3. Android APK/AAB with PWABuilder:</strong> Visit <code className="font-mono">pwabuilder.com</code>, enter your deployed HTTPS URL, verify the Manifest &amp; Service Worker score, and click Package for Stores &rarr; Android to download the APK/AAB bundle.
          </div>
          <div>
            <strong className="text-slate-900 dark:text-white">4. Daily Backup Practice:</strong> Export a JSON backup at the end of each week and save it to Google Drive or WhatsApp Self-Chat so switching phones never loses business records.
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={showRemovePinConfirm}
        title="Remove PIN lock?"
        message="Anyone opening SHAH MANAGER on this device will have direct access without entering a 4-digit PIN."
        confirmLabel="Remove PIN"
        destructive
        onCancel={() => setShowRemovePinConfirm(false)}
        onConfirm={async () => {
          setShowRemovePinConfirm(false);
          await onSaveSettings({
            ...settings,
            pinHash: null,
            updatedAt: new Date().toISOString(),
          });
          onNotify('info', 'PIN lock removed.');
        }}
      />

      <ConfirmDialog
        open={!!pendingRestore}
        title="Replace all existing data with backup?"
        message={
          pendingRestore
            ? `This validated backup (${pendingRestore.exportedAt.slice(0, 10)}) contains ${pendingRestore.data.orders.length} orders, ${pendingRestore.data.menu.length} menu items, ${pendingRestore.data.stock.length} stock items, and ${pendingRestore.data.expenses.length} expenses. Existing device data will be replaced.`
            : ''
        }
        confirmLabel="Yes, Restore Backup"
        destructive
        onCancel={() => setPendingRestore(null)}
        onConfirm={async () => {
          if (!pendingRestore) return;
          const payload = pendingRestore;
          setPendingRestore(null);
          await onRestoreBackup(payload);
        }}
      />
    </div>
  );
};

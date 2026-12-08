import React, { useState } from 'react';
import { Lock, Delete } from 'lucide-react';
import { hashPin } from '../utils/calculations';

interface PinLockScreenProps {
  businessName: string;
  tagline: string;
  expectedHash: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  businessName,
  tagline,
  expectedHash,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleDigit = async (digit: string) => {
    if (checking || pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError('');

    if (next.length === 4) {
      setChecking(true);
      try {
        const computed = await hashPin(next);
        if (computed === expectedHash) {
          onUnlock();
        } else {
          setError('Incorrect 4-digit PIN. Please try again.');
          setPin('');
        }
      } finally {
        setChecking(false);
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setError('');
    setPin('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#09100d] p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#131d18] border border-slate-200 dark:border-emerald-950 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-xl bg-[#14532d] text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 dark:text-white">
            SHAH MANAGER
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {businessName} · {tagline}
          </p>
          <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-200">
            Enter 4-digit PIN to unlock
          </p>
        </div>

        {/* PIN Dots */}
        <div className="mt-5 flex items-center justify-center gap-3" aria-label={`Entered ${pin.length} of 4 digits`}>
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition-colors ${
                idx < pin.length
                  ? 'bg-[#14532d] border-[#14532d] dark:bg-emerald-500 dark:border-emerald-500'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
            />
          ))}
        </div>

        {error && (
          <p role="alert" className="mt-3 text-center text-xs font-medium text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        {/* Keypad */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              disabled={checking}
              className="min-h-[52px] rounded-xl border border-slate-200 dark:border-emerald-950 bg-slate-50 dark:bg-[#0e1713] text-lg font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-emerald-950/60 active:scale-[0.98] transition cursor-pointer tabular-nums"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[52px] rounded-xl border border-slate-200 dark:border-emerald-950 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60 cursor-pointer"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            disabled={checking}
            className="min-h-[52px] rounded-xl border border-slate-200 dark:border-emerald-950 bg-slate-50 dark:bg-[#0e1713] text-lg font-semibold text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-emerald-950/60 active:scale-[0.98] transition cursor-pointer tabular-nums"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Backspace"
            className="min-h-[52px] rounded-xl border border-slate-200 dark:border-emerald-950 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/60 cursor-pointer"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
          App lock protects casual access on this device. Local browser storage is not hardware-encrypted.
        </p>
      </div>
    </div>
  );
};

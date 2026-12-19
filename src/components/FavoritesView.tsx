import React, { useState } from 'react';
import { ArrowRight, Calculator, ChevronDown, Plus, Star, Trash2, TrendingUp } from 'lucide-react';
import { CURRENCY_MAP, FALLBACK_USD_RATES } from '../data/currencies';
import { TranslationStrings } from '../data/i18n';
import { FavoritePair, LanguageCode } from '../types/currency';
import { formatCurrencyAmount, formatUnitRate } from '../utils/calculator';
import { CurrencyPickerModal } from './CurrencyPickerModal';
import { FlagIcon } from './FlagIcon';

interface FavoritesViewProps {
  favoritePairs: FavoritePair[];
  favoriteCurrencies: string[];
  rates: Record<string, number>;
  language: LanguageCode;
  t: TranslationStrings;
  onAddPair: (from: string, to: string) => void;
  onRemovePair: (id: string) => void;
  onToggleFavoriteCurrency: (code: string) => void;
  onOpenInConverter: (from: string, to: string, amount: number) => void;
  onOpenChart: (from: string, to: string) => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  favoritePairs,
  favoriteCurrencies,
  rates,
  language,
  t,
  onAddPair,
  onRemovePair,
  onToggleFavoriteCurrency,
  onOpenInConverter,
  onOpenChart,
}) => {
  const [testAmount, setTestAmount] = useState<string>('1000');
  const [newFrom, setNewFrom] = useState<string>('USD');
  const [newTo, setNewTo] = useState<string>('KRW');
  const [pickerSide, setPickerSide] = useState<'from' | 'to' | null>(null);

  const numericAmount = Math.max(0, parseFloat(testAmount.replace(/,/g, '')) || 0);

  const getRate = (from: string, to: string) => {
    const rFrom = rates[from] ?? FALLBACK_USD_RATES[from] ?? 1;
    const rTo = rates[to] ?? FALLBACK_USD_RATES[to] ?? 1;
    return rTo / rFrom;
  };

  return (
    <div className="h-full flex flex-col gap-2 overflow-hidden">
      {/* Compact Header + Test Amount */}
      <div className="clay-cavity rounded-[20px] px-3 py-2 flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-bold text-slate-800 truncate">{t.favoritesTitle}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          <label htmlFor="fav-test-amount" className="text-[11px] text-slate-500">
            {t.testAmountLabel}
          </label>
          <input
            id="fav-test-amount"
            type="number"
            min="0"
            value={testAmount}
            onChange={(e) => setTestAmount(e.target.value)}
            className="clay-tile rounded-xl px-2.5 py-1 w-24 font-num text-xs font-bold text-slate-800 focus:outline-none text-right"
          />
        </div>
      </div>

      {/* Starred Pairs List (fits 4 pairs cleanly, internal scroll only if many added) */}
      <div className="flex-1 min-h-0 clay-cavity rounded-[22px] p-2.5 flex flex-col gap-2 overflow-hidden">
        <div className="flex items-center justify-between px-1 shrink-0">
          <span className="text-[11px] font-bold text-slate-600">{t.starredPairs}</span>
          <span className="text-[11px] font-num text-slate-500">{favoritePairs.length}</span>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
          {favoritePairs.length === 0 ? (
            <div className="clay-tile rounded-2xl p-5 text-center text-xs text-slate-500">
              {t.emptyFavorites}
            </div>
          ) : (
            favoritePairs.map((pair) => {
              const rate = getRate(pair.from, pair.to);
              const converted = numericAmount * rate;
              const toDecimals = CURRENCY_MAP[pair.to]?.decimals ?? 2;

              return (
                <div
                  key={pair.id}
                  className="clay-tile rounded-[16px] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <FlagIcon code={pair.from} className="w-6 h-4" />
                      <span className="font-bold text-xs text-slate-800">{pair.from}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                      <FlagIcon code={pair.to} className="w-6 h-4" />
                      <span className="font-bold text-xs text-slate-800">{pair.to}</span>
                    </div>
                    <div className="font-num text-sm font-bold text-slate-900 mt-0.5 truncate">
                      {formatCurrencyAmount(converted, toDecimals)} {pair.to}
                    </div>
                    <div className="font-num text-[10px] text-slate-500">
                      1 {pair.from} = {formatUnitRate(rate)} {pair.to}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenInConverter(pair.from, pair.to, numericAmount || 1)}
                      title={t.openInConverter}
                      aria-label={t.openInConverter}
                      className="clay-gradient-blue text-white w-8 h-8 rounded-xl flex items-center justify-center"
                    >
                      <Calculator className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenChart(pair.from, pair.to)}
                      title={t.viewChart}
                      aria-label={t.viewChart}
                      className="clay-key-op w-8 h-8 rounded-xl flex items-center justify-center"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemovePair(pair.id)}
                      aria-label={`Remove ${pair.id}`}
                      className="w-7 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Starred Individual Currencies Strip */}
        {favoriteCurrencies.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 shrink-0">
            {favoriteCurrencies.map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onToggleFavoriteCurrency(code)}
                className="clay-tile px-2 py-1 rounded-xl flex items-center gap-1 text-[11px] font-bold text-slate-700 shrink-0"
              >
                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                <span>{code}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Add Pair Bar */}
      <div className="clay-cavity rounded-[18px] p-2 flex items-center justify-between gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => setPickerSide('from')}
          className="clay-tile px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-800 flex-1 justify-between"
        >
          <div className="flex items-center gap-1.5">
            <FlagIcon code={newFrom} className="w-5 h-3.5" />
            <span>{newFrom}</span>
          </div>
          <ChevronDown className="w-3 h-3 text-slate-400" />
        </button>

        <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />

        <button
          type="button"
          onClick={() => setPickerSide('to')}
          className="clay-tile px-2.5 py-1.5 rounded-xl flex items-center gap-1.5 text-xs font-bold text-slate-800 flex-1 justify-between"
        >
          <div className="flex items-center gap-1.5">
            <FlagIcon code={newTo} className="w-5 h-3.5" />
            <span>{newTo}</span>
          </div>
          <ChevronDown className="w-3 h-3 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (newFrom !== newTo) onAddPair(newFrom, newTo);
          }}
          className="clay-gradient-warm text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 min-h-[34px]"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{t.addPairAction}</span>
        </button>
      </div>

      <CurrencyPickerModal
        isOpen={pickerSide !== null}
        onClose={() => setPickerSide(null)}
        selectedCode={pickerSide === 'from' ? newFrom : newTo}
        favoriteCurrencies={favoriteCurrencies}
        onToggleFavoriteCurrency={onToggleFavoriteCurrency}
        language={language}
        t={t}
        onSelect={(code) => {
          if (pickerSide === 'from') setNewFrom(code);
          if (pickerSide === 'to') setNewTo(code);
        }}
      />
    </div>
  );
};

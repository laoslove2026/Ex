import React, { useMemo, useState } from 'react';
import { Search, Star, X, Check } from 'lucide-react';
import { CURRENCIES } from '../data/currencies';
import { TranslationStrings } from '../data/i18n';
import { LanguageCode } from '../types/currency';
import { FlagIcon } from './FlagIcon';

interface CurrencyPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (code: string) => void;
  selectedCode?: string;
  excludeCodes?: string[];
  favoriteCurrencies: string[];
  onToggleFavoriteCurrency: (code: string) => void;
  language: LanguageCode;
  t: TranslationStrings;
}

export const CurrencyPickerModal: React.FC<CurrencyPickerModalProps> = ({
  isOpen,
  onClose,
  onSelect,
  selectedCode,
  excludeCodes = [],
  favoriteCurrencies,
  onToggleFavoriteCurrency,
  language,
  t,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CURRENCIES.filter((c) => {
      if (!q) return true;
      const codeMatch = c.code.toLowerCase().includes(q);
      const nameMatch = Object.values(c.names).some((n) => n.toLowerCase().includes(q));
      return codeMatch || nameMatch;
    });
  }, [query]);

  const favoriteList = useMemo(
    () => filtered.filter((c) => favoriteCurrencies.includes(c.code)),
    [filtered, favoriteCurrencies]
  );

  const otherList = useMemo(
    () => filtered.filter((c) => !favoriteCurrencies.includes(c.code)),
    [filtered, favoriteCurrencies]
  );

  if (!isOpen) return null;

  const renderItem = (code: string, symbol: string, name: string) => {
    const isSelected = code === selectedCode;
    const isExcluded = excludeCodes.includes(code) && !isSelected;
    const isFav = favoriteCurrencies.includes(code);

    return (
      <div
        key={code}
        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl transition-all ${
          isSelected
            ? 'clay-row-active'
            : isExcluded
              ? 'opacity-45 bg-white/30'
              : 'clay-tile cursor-pointer'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelect(code);
            setQuery('');
            onClose();
          }}
          className="flex items-center gap-3 flex-1 min-w-0 text-left min-h-[40px]"
        >
          <FlagIcon code={code} className="w-9 h-6" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-slate-800">{code}</span>
              <span className="text-xs font-num text-slate-500">{symbol}</span>
            </div>
            <p className="text-xs text-slate-500 truncate">{name}</p>
          </div>
          {isSelected && (
            <span className="w-6 h-6 rounded-full clay-gradient-blue flex items-center justify-center text-white shrink-0">
              <Check className="w-3.5 h-3.5" />
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavoriteCurrency(code);
          }}
          aria-label={`Toggle favorite ${code}`}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl hover:bg-white/70 transition-colors shrink-0"
        >
          <Star
            className={`w-4 h-4 transition-colors ${
              isFav ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
            }`}
          />
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/25 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="clay-tray w-full sm:max-w-md rounded-t-[30px] sm:rounded-[30px] p-5 max-h-[85vh] flex flex-col gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-800">{t.selectCurrency}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="clay-tile w-10 h-10 rounded-full flex items-center justify-center text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="clay-cavity rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCurrencyPlaceholder}
            autoFocus
            className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-slate-500 hover:text-slate-700 px-1.5 py-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="overflow-y-auto space-y-4 pr-1 pb-2">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">{t.noResults}</div>
          ) : (
            <>
              {favoriteList.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500 px-1">{t.favoritesSection}</p>
                  <div className="space-y-2">
                    {favoriteList.map((c) => renderItem(c.code, c.symbol, c.names[language]))}
                  </div>
                </div>
              )}

              {otherList.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-500 px-1">{t.allCurrenciesSection}</p>
                  <div className="space-y-2">
                    {otherList.map((c) => renderItem(c.code, c.symbol, c.names[language]))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

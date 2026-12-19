import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronDown, RefreshCw, Star, TrendingDown, TrendingUp } from 'lucide-react';
import { TranslationStrings } from '../data/i18n';
import { fetchHistoricalSeries } from '../services/exchangeApi';
import { HistoricalPoint, LanguageCode, TimeRange } from '../types/currency';
import { formatUnitRate } from '../utils/calculator';
import { CurrencyPickerModal } from './CurrencyPickerModal';
import { FlagIcon } from './FlagIcon';

interface ChartsViewProps {
  fromCode: string;
  toCode: string;
  rates: Record<string, number>;
  favoriteCurrencies: string[];
  isPairFavorite: boolean;
  language: LanguageCode;
  t: TranslationStrings;
  onChangePair: (from: string, to: string) => void;
  onToggleFavoriteCurrency: (code: string) => void;
  onToggleFavoritePair: (from: string, to: string) => void;
}

const RANGES: TimeRange[] = ['7D', '1M', '3M', '6M', '1Y'];

export const ChartsView: React.FC<ChartsViewProps> = ({
  fromCode,
  toCode,
  rates,
  favoriteCurrencies,
  isPairFavorite,
  language,
  t,
  onChangePair,
  onToggleFavoriteCurrency,
  onToggleFavoritePair,
}) => {
  const [range, setRange] = useState<TimeRange>('1M');
  const [points, setPoints] = useState<HistoricalPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [pickerSide, setPickerSide] = useState<'from' | 'to' | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    setHoverIndex(null);

    fetchHistoricalSeries(fromCode, toCode, range, rates)
      .then((series) => {
        if (!cancelled) {
          setPoints(series);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [fromCode, toCode, range, rates, reloadTick]);

  const stats = useMemo(() => {
    if (points.length === 0) {
      return { current: 0, high: 0, low: 0, avg: 0, deltaPct: 0 };
    }
    const values = points.map((p) => p.rate);
    const first = values[0];
    const current = values[values.length - 1];
    const high = Math.max(...values);
    const low = Math.min(...values);
    const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
    const deltaPct = first > 0 ? ((current - first) / first) * 100 : 0;
    return { current, high, low, avg, deltaPct };
  }, [points]);

  const rangeLabels: Record<TimeRange, string> = {
    '7D': t.period7D,
    '1M': t.period1M,
    '3M': t.period3M,
    '6M': t.period6M,
    '1Y': t.period1Y,
  };

  const width = 360;
  const height = 210;
  const padLeft = 10;
  const padRight = 10;
  const padTop = 22;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const chartGeometry = useMemo(() => {
    if (points.length < 2) {
      return { coords: [], linePath: '', areaPath: '', yTicks: [] as number[] };
    }
    const vals = points.map((p) => p.rate);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = maxVal - minVal || maxVal * 0.01 || 1;
    const paddedMin = minVal - span * 0.14;
    const paddedMax = maxVal + span * 0.14;
    const paddedSpan = paddedMax - paddedMin || 1;

    const coords = points.map((p, idx) => {
      const x = padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + (1 - (p.rate - paddedMin) / paddedSpan) * plotH;
      return { x, y, ...p };
    });

    const linePath = coords
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

    const yTicks = [paddedMax, paddedMin + paddedSpan * 0.5, paddedMin];
    return { coords, linePath, areaPath, yTicks };
  }, [points, plotW, plotH]);

  const activePoint =
    hoverIndex !== null && chartGeometry.coords[hoverIndex]
      ? chartGeometry.coords[hoverIndex]
      : chartGeometry.coords[chartGeometry.coords.length - 1] ?? null;

  const isPositive = stats.deltaPct >= 0;

  return (
    <div className="h-full flex flex-col gap-2 overflow-hidden">
      {/* Pair & Timeframe Controls */}
      <div className="clay-cavity rounded-[20px] p-2.5 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setPickerSide('from')}
            className="clay-tile flex-1 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-1.5 min-h-[38px]"
          >
            <div className="flex items-center gap-1.5">
              <FlagIcon code={fromCode} className="w-6 h-4" />
              <span className="font-bold text-xs text-slate-800">{fromCode}</span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onChangePair(toCode, fromCode)}
            aria-label={t.swapCurrencies}
            className="clay-key-op w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPickerSide('to')}
            className="clay-tile flex-1 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-1.5 min-h-[38px]"
          >
            <div className="flex items-center gap-1.5">
              <FlagIcon code={toCode} className="w-6 h-4" />
              <span className="font-bold text-xs text-slate-800">{toCode}</span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onToggleFavoritePair(fromCode, toCode)}
            aria-label="Favorite currency pair"
            className="clay-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                isPairFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
              }`}
            />
          </button>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap transition-all ${
                range === r
                  ? 'clay-gradient-blue text-white'
                  : 'clay-tile text-slate-600'
              }`}
            >
              {rangeLabels[r]}
            </button>
          ))}
        </div>
      </div>

      {/* Main Chart Card (Stretches cleanly to fill screen) */}
      <div className="flex-1 min-h-0 clay-cavity rounded-[22px] p-2.5 flex flex-col justify-between gap-2 overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-1 shrink-0">
          <div>
            <div className="text-[11px] text-slate-500 font-medium">{t.chartTitle}</div>
            <div className="font-num text-base font-bold text-slate-900">
              {activePoint ? `1 ${fromCode} = ${formatUnitRate(activePoint.rate)} ${toCode}` : '—'}
            </div>
          </div>

          {!loading && !error && activePoint && (
            <div className="text-right">
              <div className="font-num text-[11px] text-slate-500">{activePoint.date}</div>
              <div
                className={`inline-flex items-center gap-0.5 font-num text-xs font-bold ${
                  isPositive ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="w-3 h-3" />
                ) : (
                  <TrendingDown className="w-3 h-3" />
                )}
                {isPositive ? '+' : ''}
                {stats.deltaPct.toFixed(2)}%
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 clay-tile rounded-[18px] p-2 flex items-center justify-center overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center gap-1.5 text-slate-500 text-xs">
              <RefreshCw className="w-4 h-4 animate-spin text-[#5874F5]" />
              <span>{t.loadingChart}</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
              <span>{t.chartError}</span>
              <button
                type="button"
                onClick={() => setReloadTick((n) => n + 1)}
                className="clay-gradient-blue text-white px-3.5 py-1.5 rounded-xl text-xs font-semibold"
              >
                {t.retry}
              </button>
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${width} ${height}`}
              preserveAspectRatio="none"
              className="w-full h-full overflow-visible select-none"
              onMouseLeave={() => setHoverIndex(null)}
            >
              <defs>
                <linearGradient id="chartStrokeGradM" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#4FB6FF" />
                  <stop offset="55%" stopColor="#6B7CFF" />
                  <stop offset="100%" stopColor="#9B6BFF" />
                </linearGradient>
                <linearGradient id="chartFillGradM" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#6B7CFF" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#4FB6FF" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {chartGeometry.yTicks.map((tickVal, idx) => {
                const y = padTop + (idx / 2) * plotH;
                return (
                  <g key={idx}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="rgba(148,163,184,0.28)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft + 2}
                      y={y - 4}
                      fill="#64748B"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {formatUnitRate(tickVal)}
                    </text>
                  </g>
                );
              })}

              {chartGeometry.areaPath && (
                <path d={chartGeometry.areaPath} fill="url(#chartFillGradM)" />
              )}
              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="url(#chartStrokeGradM)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {chartGeometry.coords.length >= 2 &&
                [0, Math.floor(chartGeometry.coords.length / 2), chartGeometry.coords.length - 1].map(
                  (idx) => {
                    const pt = chartGeometry.coords[idx];
                    if (!pt) return null;
                    const anchor =
                      idx === 0
                        ? 'start'
                        : idx === chartGeometry.coords.length - 1
                          ? 'end'
                          : 'middle';
                    return (
                      <text
                        key={idx}
                        x={pt.x}
                        y={height - 6}
                        textAnchor={anchor}
                        fill="#64748B"
                        fontSize="9.5"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {pt.date.slice(5)}
                      </text>
                    );
                  }
                )}

              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    y1={padTop}
                    x2={activePoint.x}
                    y2={padTop + plotH}
                    stroke="rgba(107, 124, 255, 0.45)"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="5"
                    fill="#FFFFFF"
                    stroke="#6B7CFF"
                    strokeWidth="2.5"
                  />
                </g>
              )}

              {chartGeometry.coords.map((pt, idx) => {
                const colW = plotW / Math.max(chartGeometry.coords.length, 1);
                return (
                  <rect
                    key={pt.date}
                    x={pt.x - colW / 2}
                    y={padTop}
                    width={colW}
                    height={plotH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoverIndex(idx)}
                    onTouchStart={() => setHoverIndex(idx)}
                  />
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Bottom 4 KPI Strip (Compact, single-row or 2x2) */}
      <div className="grid grid-cols-4 gap-1.5 shrink-0">
        <div className="clay-tile rounded-xl p-2 text-center">
          <p className="text-[10px] text-slate-500 truncate">{t.periodHigh}</p>
          <p className="font-num text-xs font-bold text-slate-800 truncate mt-0.5">
            {loading ? '—' : formatUnitRate(stats.high)}
          </p>
        </div>
        <div className="clay-tile rounded-xl p-2 text-center">
          <p className="text-[10px] text-slate-500 truncate">{t.periodLow}</p>
          <p className="font-num text-xs font-bold text-slate-800 truncate mt-0.5">
            {loading ? '—' : formatUnitRate(stats.low)}
          </p>
        </div>
        <div className="clay-tile rounded-xl p-2 text-center">
          <p className="text-[10px] text-slate-500 truncate">{t.periodAverage}</p>
          <p className="font-num text-xs font-bold text-slate-800 truncate mt-0.5">
            {loading ? '—' : formatUnitRate(stats.avg)}
          </p>
        </div>
        <div className="clay-tile rounded-xl p-2 text-center">
          <p className="text-[10px] text-slate-500 truncate">{t.periodChange}</p>
          <p
            className={`font-num text-xs font-bold truncate mt-0.5 ${
              isPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {loading ? '—' : `${isPositive ? '+' : ''}${stats.deltaPct.toFixed(1)}%`}
          </p>
        </div>
      </div>

      <CurrencyPickerModal
        isOpen={pickerSide !== null}
        onClose={() => setPickerSide(null)}
        selectedCode={pickerSide === 'from' ? fromCode : toCode}
        favoriteCurrencies={favoriteCurrencies}
        onToggleFavoriteCurrency={onToggleFavoriteCurrency}
        language={language}
        t={t}
        onSelect={(code) => {
          if (pickerSide === 'from') {
            onChangePair(code, toCode);
          } else if (pickerSide === 'to') {
            onChangePair(fromCode, code);
          }
        }}
      />
    </div>
  );
};

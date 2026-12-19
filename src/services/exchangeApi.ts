import { FALLBACK_USD_RATES } from '../data/currencies';
import { HistoricalPoint, LiveRatesData, TimeRange } from '../types/currency';

const LIVE_CACHE_KEY = 'currency_plus_live_rates_v1';
const HISTORY_CACHE_PREFIX = 'currency_plus_hist_v1_';

export async function fetchLiveRates(forceRefresh = false): Promise<{
  data: LiveRatesData;
  isFallback: boolean;
}> {
  if (!forceRefresh) {
    try {
      const cachedRaw = localStorage.getItem(LIVE_CACHE_KEY);
      if (cachedRaw) {
        const cached: LiveRatesData = JSON.parse(cachedRaw);
        const ageMs = Date.now() - cached.updatedAt;
        if (ageMs < 5 * 60 * 1000 && cached.rates?.LAK && cached.rates?.KRW) {
          return { data: cached, isFallback: false };
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  // Primary: open.er-api.com (supports 160+ currencies including LAK, KRW, CNY, USD)
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      cache: 'no-store',
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.result === 'success' && json?.rates) {
        const normalized: Record<string, number> = {};
        for (const [k, v] of Object.entries(json.rates)) {
          if (typeof v === 'number' && v > 0) {
            normalized[k.toUpperCase()] = v;
          }
        }
        const data: LiveRatesData = {
          base: 'USD',
          rates: normalized,
          updatedAt: json.time_last_update_unix ? json.time_last_update_unix * 1000 : Date.now(),
          source: 'ExchangeRate-API',
        };
        try {
          localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore quota error
        }
        return { data, isFallback: false };
      }
    }
  } catch {
    // try secondary endpoint
  }

  // Secondary: @fawazahmed0/currency-api on jsDelivr CDN
  try {
    const res = await fetch(
      'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
      { cache: 'no-store' }
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.usd) {
        const normalized: Record<string, number> = {};
        for (const [k, v] of Object.entries(json.usd)) {
          if (typeof v === 'number' && v > 0) {
            normalized[k.toUpperCase()] = v;
          }
        }
        const data: LiveRatesData = {
          base: 'USD',
          rates: normalized,
          updatedAt: Date.now(),
          source: 'Currency-API',
        };
        try {
          localStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(data));
        } catch {
          // ignore
        }
        return { data, isFallback: false };
      }
    }
  } catch {
    // fall through to cached or baseline
  }

  // Fallback to stale cache if present
  try {
    const cachedRaw = localStorage.getItem(LIVE_CACHE_KEY);
    if (cachedRaw) {
      return { data: JSON.parse(cachedRaw), isFallback: true };
    }
  } catch {
    // ignore
  }

  return {
    data: {
      base: 'USD',
      rates: FALLBACK_USD_RATES,
      updatedAt: Date.now(),
      source: 'Offline Baseline',
    },
    isFallback: true,
  };
}

function formatDateISO(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getSampleDates(range: TimeRange): string[] {
  const today = new Date();
  // Anchor to yesterday UTC for guaranteed availability on CDN daily snapshots
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

  let totalDays = 7;
  let sampleCount = 8;

  switch (range) {
    case '7D':
      totalDays = 7;
      sampleCount = 8;
      break;
    case '1M':
      totalDays = 30;
      sampleCount = 15;
      break;
    case '3M':
      totalDays = 90;
      sampleCount = 16;
      break;
    case '6M':
      totalDays = 180;
      sampleCount = 16;
      break;
    case '1Y':
      totalDays = 365;
      sampleCount = 16;
      break;
  }

  const dates: string[] = [];
  for (let i = sampleCount - 1; i >= 0; i--) {
    const daysAgo = Math.round((i / (sampleCount - 1)) * totalDays);
    const dt = new Date(end.getTime() - daysAgo * 86400000);
    const iso = formatDateISO(dt);
    if (!dates.includes(iso)) {
      dates.push(iso);
    }
  }
  return dates;
}

export async function fetchHistoricalSeries(
  fromCode: string,
  toCode: string,
  range: TimeRange,
  liveUsdRates: Record<string, number>
): Promise<HistoricalPoint[]> {
  const from = fromCode.toUpperCase();
  const to = toCode.toUpperCase();

  if (from === to) {
    const dates = getSampleDates(range);
    return dates.map((date) => ({ date, rate: 1 }));
  }

  const todayKey = formatDateISO(new Date());
  const cacheKey = `${HISTORY_CACHE_PREFIX}${from}_${to}_${range}_${todayKey}`;

  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed: HistoricalPoint[] = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length >= 4) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const sampleDates = getSampleDates(range);
  const fromLower = from.toLowerCase();
  const toLower = to.toLowerCase();

  const results = await Promise.allSettled(
    sampleDates.map(async (dateStr, idx) => {
      // For today's date (the last point), use live rates if available or latest CDN
      const isLast = idx === sampleDates.length - 1;
      const url = isLast
        ? 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json'
        : `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${dateStr}/v1/currencies/usd.min.json`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const usdMap = json?.usd;
      if (!usdMap) throw new Error('Missing USD rates');

      const rFrom = fromLower === 'usd' ? 1 : Number(usdMap[fromLower]);
      const rTo = toLower === 'usd' ? 1 : Number(usdMap[toLower]);
      if (!Number.isFinite(rFrom) || !Number.isFinite(rTo) || rFrom <= 0 || rTo <= 0) {
        throw new Error('Currency not in snapshot');
      }
      return {
        date: dateStr,
        rate: rTo / rFrom,
      } satisfies HistoricalPoint;
    })
  );

  const validPoints: HistoricalPoint[] = [];
  for (const res of results) {
    if (res.status === 'fulfilled') {
      validPoints.push(res.value);
    }
  }

  // Ensure last point aligns accurately with current live rates
  const liveFrom = liveUsdRates[from] ?? FALLBACK_USD_RATES[from] ?? 1;
  const liveTo = liveUsdRates[to] ?? FALLBACK_USD_RATES[to] ?? 1;
  const currentCrossRate = liveTo / liveFrom;

  if (validPoints.length >= 2) {
    validPoints[validPoints.length - 1] = {
      date: validPoints[validPoints.length - 1].date,
      rate: currentCrossRate,
    };
    try {
      localStorage.setItem(cacheKey, JSON.stringify(validPoints));
    } catch {
      // ignore
    }
    return validPoints;
  }

  // Deterministic smooth fallback if network offline
  throw new Error('Unable to fetch historical data');
}

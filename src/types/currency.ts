export type LanguageCode = 'ko' | 'en' | 'lo' | 'zh' | 'ja' | 'vi' | 'th';

export type ActiveTab = 'converter' | 'translate' | 'charts' | 'favorites' | 'myrates';

export type TimeRange = '7D' | '1M' | '3M' | '6M' | '1Y';

export interface CurrencyMeta {
  code: string;
  symbol: string;
  decimals: number;
  countryCode: string;
  names: Record<LanguageCode, string>;
}

export interface LiveRatesData {
  base: string;
  rates: Record<string, number>;
  updatedAt: number; // unix ms
  source: string;
}

export interface HistoricalPoint {
  date: string; // YYYY-MM-DD
  rate: number;
}

export interface FavoritePair {
  id: string; // e.g. "LAK-KRW"
  from: string;
  to: string;
}

export interface CustomRateRule {
  id: string; // e.g. "USD-LAK"
  from: string;
  to: string;
  mode: 'fixed' | 'spread';
  fixedRate: number;
  spreadPercent: number; // e.g. -1.5 means 1.5% less than market
  enabled: boolean;
  note?: string;
}

export type BusinessCategory = 'exchange' | 'food' | 'cafe' | 'medical' | 'hotel' | 'etc';

export interface BusinessTranslation {
  lang: LanguageCode;
  name: string;
  address?: string;
  hours?: string;
  note?: string;
  tags: string[];
  translatedAt: number;
}

export interface BusinessPlace {
  id: string;
  name: string;
  category: BusinessCategory;
  sourceLang?: LanguageCode;
  phone?: string;
  address?: string;
  hours?: string;
  note?: string;
  tags?: string[];
  mapUrl?: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt?: number;
  /** Languages currently stored in SQLite translations table */
  translatedLangs?: LanguageCode[];
  /** Present on admin API responses for viewing/editing source & localized text */
  translations?: Partial<Record<LanguageCode, BusinessTranslation>>;
}

import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import http from 'http';
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const SUPPORTED_LANGS = ['ko', 'en', 'lo', 'zh', 'ja', 'vi', 'th'] as const;
type SupportedLang = (typeof SUPPORTED_LANGS)[number];
const SUPPORTED_LANG_SET = new Set<string>(SUPPORTED_LANGS);

const LANG_NAME_MAP: Record<string, string> = {
  auto: 'auto-detected source language',
  ko: 'Korean (한국어)',
  lo: 'Lao (ພາສາລາວ)',
  en: 'English',
  zh: 'Simplified Chinese (中文)',
  ja: 'Japanese (日本語)',
  vi: 'Vietnamese (Tiếng Việt)',
  th: 'Thai (ภาษาไทย)',
};

const CATEGORY_LABEL_EN: Record<string, string> = {
  exchange: 'Currency Exchange',
  food: 'Restaurant / Food',
  cafe: 'Cafe / Bakery',
  medical: 'Hospital / Clinic / Pharmacy',
  hotel: 'Hotel / Accommodation',
  etc: 'Local Business / Service',
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'moarates.sqlite');
const LEGACY_BUSINESSES_JSON = path.resolve(DATA_DIR, 'businesses.json');
const LEGACY_ADMIN_AUTH_JSON = path.resolve(DATA_DIR, 'admin-auth.json');

const ALLOWED_CATEGORIES = new Set(['exchange', 'food', 'cafe', 'medical', 'hotel', 'etc']);
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const adminSessions = new Map<string, number>();

interface BusinessTranslationRecord {
  lang: SupportedLang;
  name: string;
  address?: string;
  hours?: string;
  note?: string;
  tags: string[];
  translatedAt: number;
}

interface StoredBusinessRow {
  id: string;
  name: string;
  category: string;
  source_lang: string;
  phone: string | null;
  address: string | null;
  hours: string | null;
  note: string | null;
  tags_json: string;
  map_url: string | null;
  pinned: number;
  created_at: number;
  updated_at: number;
}

interface PublicBusinessJoinedRow extends StoredBusinessRow {
  t_name: string | null;
  t_address: string | null;
  t_hours: string | null;
  t_note: string | null;
  t_tags_json: string | null;
}

interface TranslationRow {
  business_id: string;
  lang: string;
  name: string;
  address: string | null;
  hours: string | null;
  note: string | null;
  tags_json: string;
  translated_at: number;
}

interface AdminAuthRecord {
  salt: string;
  hash: string;
  createdAt: number;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function parseTagsJson(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  } catch {
    return [];
  }
}

function sanitizeTags(value: unknown): string[] {
  let rawList: string[] = [];
  if (Array.isArray(value)) {
    rawList = value.filter((item): item is string => typeof item === 'string');
  } else if (typeof value === 'string') {
    rawList = value.split(/[,，\n]/);
  }
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of rawList) {
    const cleaned = item.trim().replace(/^#+/, '').trim().slice(0, 30);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 8) break;
  }
  return result;
}

function normalizeSourceLang(value: unknown): SupportedLang | 'auto' {
  if (typeof value === 'string') {
    if (value === 'auto') return 'auto';
    if (SUPPORTED_LANG_SET.has(value)) return value as SupportedLang;
  }
  return 'ko';
}

function normalizePublicLang(value: unknown): SupportedLang {
  if (typeof value === 'string' && SUPPORTED_LANG_SET.has(value)) {
    return value as SupportedLang;
  }
  return 'ko';
}

function sanitizeOptionalString(value: unknown, maxLen: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function sanitizeMapUrl(value: unknown): { url?: string; error?: string } {
  if (typeof value !== 'string') return {};
  const trimmed = value.trim();
  if (!trimmed) return {};
  if (trimmed.length > 400) return { error: '지도 링크가 너무 깁니다.' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { error: '지도 링크는 http:// 또는 https:// 주소만 허용됩니다.' };
    }
    return { url: parsed.toString() };
  } catch {
    return { error: '올바른 지도 링크 형식이 아닙니다.' };
  }
}

function initDatabase(): DatabaseSync {
  ensureDataDir();
  if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid database path');
  }
  const db = new DatabaseSync(DB_FILE);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      salt TEXT NOT NULL,
      hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS businesses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      source_lang TEXT NOT NULL DEFAULT 'ko',
      phone TEXT,
      address TEXT,
      hours TEXT,
      note TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      map_url TEXT,
      pinned INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS business_translations (
      business_id TEXT NOT NULL,
      lang TEXT NOT NULL,
      name TEXT NOT NULL,
      address TEXT,
      hours TEXT,
      note TEXT,
      tags_json TEXT NOT NULL DEFAULT '[]',
      translated_at INTEGER NOT NULL,
      PRIMARY KEY (business_id, lang),
      FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_business_translations_lang
      ON business_translations(lang);
  `);

  migrateLegacyJsonIfNeeded(db);
  return db;
}

function migrateLegacyJsonIfNeeded(db: DatabaseSync) {
  try {
    const authCount = db.prepare('SELECT COUNT(*) AS cnt FROM admin_auth').get() as { cnt: number };
    if (authCount.cnt === 0 && fs.existsSync(LEGACY_ADMIN_AUTH_JSON)) {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_ADMIN_AUTH_JSON, 'utf8')) as Partial<AdminAuthRecord>;
      if (typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
        db.prepare(
          'INSERT OR IGNORE INTO admin_auth (id, salt, hash, created_at) VALUES (1, ?, ?, ?)'
        ).run(parsed.salt, parsed.hash, Number(parsed.createdAt) || Date.now());
      }
    }
  } catch {
    // ignore legacy auth migration errors
  }

  try {
    const bizCount = db.prepare('SELECT COUNT(*) AS cnt FROM businesses').get() as { cnt: number };
    if (bizCount.cnt === 0 && fs.existsSync(LEGACY_BUSINESSES_JSON)) {
      const parsed = JSON.parse(fs.readFileSync(LEGACY_BUSINESSES_JSON, 'utf8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        const insertBiz = db.prepare(`
          INSERT OR IGNORE INTO businesses
            (id, name, category, source_lang, phone, address, hours, note, tags_json, map_url, pinned, created_at, updated_at)
          VALUES (?, ?, ?, 'ko', ?, ?, ?, ?, '[]', ?, ?, ?, ?)
        `);
        const insertTrans = db.prepare(`
          INSERT OR IGNORE INTO business_translations
            (business_id, lang, name, address, hours, note, tags_json, translated_at)
          VALUES (?, 'ko', ?, ?, ?, ?, '[]', ?)
        `);
        db.exec('BEGIN');
        try {
          for (const raw of parsed) {
            if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') continue;
            const cat = ALLOWED_CATEGORIES.has(String(raw.category)) ? String(raw.category) : 'etc';
            const ts = Number(raw.createdAt) || Date.now();
            insertBiz.run(
              raw.id,
              sanitizeOptionalString(raw.name, 80) ?? raw.name.slice(0, 80),
              cat,
              sanitizeOptionalString(raw.phone, 40) ?? null,
              sanitizeOptionalString(raw.address, 160) ?? null,
              sanitizeOptionalString(raw.hours, 80) ?? null,
              sanitizeOptionalString(raw.note, 200) ?? null,
              sanitizeMapUrl(raw.mapUrl).url ?? null,
              raw.pinned ? 1 : 0,
              ts,
              ts
            );
            insertTrans.run(
              raw.id,
              sanitizeOptionalString(raw.name, 80) ?? raw.name.slice(0, 80),
              sanitizeOptionalString(raw.address, 160) ?? null,
              sanitizeOptionalString(raw.hours, 80) ?? null,
              sanitizeOptionalString(raw.note, 200) ?? null,
              ts
            );
          }
          db.exec('COMMIT');
        } catch {
          db.exec('ROLLBACK');
        }
      }
    }
  } catch {
    // ignore legacy business migration errors
  }
}

const db = initDatabase();

function readAdminAuth(): AdminAuthRecord | null {
  try {
    const row = db
      .prepare('SELECT salt, hash, created_at FROM admin_auth WHERE id = 1')
      .get() as { salt: string; hash: string; created_at: number } | undefined;
    if (!row) return null;
    return { salt: row.salt, hash: row.hash, createdAt: row.created_at };
  } catch {
    return null;
  }
}

function writeAdminAuth(salt: string, hash: string, createdAt: number) {
  db.prepare(
    'INSERT INTO admin_auth (id, salt, hash, created_at) VALUES (1, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET salt = excluded.salt, hash = excluded.hash, created_at = excluded.created_at'
  ).run(salt, hash, createdAt);
}

function getBusinessRowById(id: string): StoredBusinessRow | undefined {
  return db
    .prepare(
      `SELECT id, name, category, source_lang, phone, address, hours, note, tags_json, map_url, pinned, created_at, updated_at
       FROM businesses WHERE id = ?`
    )
    .get(id) as StoredBusinessRow | undefined;
}

function listPublicBusinesses(lang: SupportedLang) {
  const rows = db
    .prepare(
      `SELECT
         b.id, b.name, b.category, b.source_lang, b.phone, b.address, b.hours, b.note, b.tags_json,
         b.map_url, b.pinned, b.created_at, b.updated_at,
         bt.name AS t_name, bt.address AS t_address, bt.hours AS t_hours, bt.note AS t_note, bt.tags_json AS t_tags_json
       FROM businesses b
       LEFT JOIN business_translations bt
         ON b.id = bt.business_id AND bt.lang = ?
       ORDER BY b.pinned DESC, b.created_at DESC`
    )
    .all(lang) as unknown as PublicBusinessJoinedRow[];

  return rows.map((row) => {
    const localizedTags = row.t_tags_json ? parseTagsJson(row.t_tags_json) : [];
    const sourceTags = parseTagsJson(row.tags_json);
    return {
      id: row.id,
      name: row.t_name || row.name,
      category: row.category,
      sourceLang: row.source_lang,
      phone: row.phone ?? undefined,
      address: (row.t_address !== null ? row.t_address : row.address) || undefined,
      hours: (row.t_hours !== null ? row.t_hours : row.hours) || undefined,
      note: (row.t_note !== null ? row.t_note : row.note) || undefined,
      tags: localizedTags.length > 0 ? localizedTags : sourceTags,
      mapUrl: row.map_url ?? undefined,
      pinned: Boolean(row.pinned),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

function listAdminBusinesses() {
  const bizRows = db
    .prepare(
      `SELECT id, name, category, source_lang, phone, address, hours, note, tags_json, map_url, pinned, created_at, updated_at
       FROM businesses
       ORDER BY pinned DESC, created_at DESC`
    )
    .all() as unknown as StoredBusinessRow[];

  const transRows = db
    .prepare(
      `SELECT business_id, lang, name, address, hours, note, tags_json, translated_at
       FROM business_translations`
    )
    .all() as unknown as TranslationRow[];

  const transByBiz = new Map<string, Partial<Record<SupportedLang, BusinessTranslationRecord>>>();
  for (const tr of transRows) {
    if (!SUPPORTED_LANG_SET.has(tr.lang)) continue;
    const lang = tr.lang as SupportedLang;
    let bucket = transByBiz.get(tr.business_id);
    if (!bucket) {
      bucket = {};
      transByBiz.set(tr.business_id, bucket);
    }
    bucket[lang] = {
      lang,
      name: tr.name,
      address: tr.address ?? undefined,
      hours: tr.hours ?? undefined,
      note: tr.note ?? undefined,
      tags: parseTagsJson(tr.tags_json),
      translatedAt: tr.translated_at,
    };
  }

  return bizRows.map((row) => {
    const translations = transByBiz.get(row.id) ?? {};
    const translatedLangs = SUPPORTED_LANGS.filter((lang) => Boolean(translations[lang]));
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      sourceLang: row.source_lang,
      phone: row.phone ?? undefined,
      address: row.address ?? undefined,
      hours: row.hours ?? undefined,
      note: row.note ?? undefined,
      tags: parseTagsJson(row.tags_json),
      mapUrl: row.map_url ?? undefined,
      pinned: Boolean(row.pinned),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      translatedLangs,
      translations,
    };
  });
}

function saveTranslationMap(
  businessId: string,
  translations: Partial<Record<SupportedLang, Omit<BusinessTranslationRecord, 'lang' | 'translatedAt'>>>,
  now: number
) {
  const stmt = db.prepare(`
    INSERT INTO business_translations
      (business_id, lang, name, address, hours, note, tags_json, translated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(business_id, lang) DO UPDATE SET
      name = excluded.name,
      address = excluded.address,
      hours = excluded.hours,
      note = excluded.note,
      tags_json = excluded.tags_json,
      translated_at = excluded.translated_at
  `);

  db.exec('BEGIN');
  try {
    for (const lang of SUPPORTED_LANGS) {
      const item = translations[lang];
      if (!item || !item.name) continue;
      stmt.run(
        businessId,
        lang,
        item.name,
        item.address ?? null,
        item.hours ?? null,
        item.note ?? null,
        JSON.stringify(item.tags ?? []),
        now
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

interface TranslateBusinessInput {
  name: string;
  category: string;
  address?: string;
  hours?: string;
  note?: string;
  tags: string[];
  sourceLang: SupportedLang | 'auto';
}

interface TranslateBusinessResult {
  status: 'ok' | 'failed';
  detectedLang?: SupportedLang;
  translations?: Partial<Record<SupportedLang, Omit<BusinessTranslationRecord, 'lang' | 'translatedAt'>>>;
  error?: string;
}

function buildLanguageEntrySchema(langLabel: string) {
  return {
    type: 'object',
    description: `Localized fields in ${langLabel}.`,
    properties: {
      name: { type: 'string', description: 'Localized business name (keep recognizable brand name).' },
      address: { type: 'string', description: 'Localized address/location hint, or empty string if source is empty.' },
      hours: { type: 'string', description: 'Localized opening hours keeping exact times, or empty string if source is empty.' },
      note: { type: 'string', description: 'Localized description/memo, or empty string if source is empty.' },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: '2 to 4 concise tags without # symbol, translated from source tags or derived strictly from provided facts.',
      },
    },
    required: ['name', 'address', 'hours', 'note', 'tags'],
  };
}

async function translateBusinessFields(input: TranslateBusinessInput): Promise<TranslateBusinessResult> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 'failed',
      error: 'GEMINI_API_KEY가 설정되어 있지 않아 AI 자동 번역을 건너뛰었습니다. Settings > Secrets를 확인해 주세요.',
    };
  }

  try {
    const langProperties: Record<string, object> = {};
    for (const code of SUPPORTED_LANGS) {
      langProperties[code] = buildLanguageEntrySchema(LANG_NAME_MAP[code]);
    }

    const systemInstruction =
      'You are a multilingual localization editor for a local travel & currency-exchange mobile directory app. ' +
      'Given a single business entry written in one language, translate and localize its fields into all 7 target languages: ko, en, lo, zh, ja, vi, th. ' +
      'Rules:\n' +
      '1. Keep business names recognizable (for non-native scripts, provide a natural transliteration or keep the key proper name clear).\n' +
      '2. Translate address, hours (preserve exact numeric times like 09:00-21:00), and note/description naturally.\n' +
      '3. If a source field (address, hours, note) is empty, output an empty string "" for that field in every language.\n' +
      '4. For tags: if source tags are provided, translate every source tag concisely (no # symbol). If source tags are empty, generate 2 to 4 concise, factual tags based ONLY on the business name, category, and description/hours provided (do NOT invent claims like 24h, free Wi-Fi, or discounts that were not stated).\n' +
      '5. Return strictly valid JSON matching the requested schema.';

    const sourceDescriptor =
      input.sourceLang === 'auto' ? 'Auto-detect language' : LANG_NAME_MAP[input.sourceLang];

    const userPrompt = JSON.stringify(
      {
        sourceLanguage: sourceDescriptor,
        category: CATEGORY_LABEL_EN[input.category] ?? input.category,
        name: input.name,
        address: input.address ?? '',
        hours: input.hours ?? '',
        note: input.note ?? '',
        tags: input.tags,
      },
      null,
      2
    );

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: `Localize this business listing into ko, en, lo, zh, ja, vi, th:\n\n${userPrompt}`,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedLang: {
              type: 'string',
              description: 'ISO 639-1 code of the input language (one of ko, en, lo, zh, ja, vi, th).',
            },
            translations: {
              type: 'object',
              properties: langProperties,
              required: [...SUPPORTED_LANGS],
            },
          },
          required: ['detectedLang', 'translations'],
        },
      },
    });

    const rawOutput = interaction.output_text?.trim();
    if (!rawOutput) {
      return { status: 'failed', error: 'AI 번역 응답이 비어 있습니다. 다시 시도해 주세요.' };
    }

    const parsed = JSON.parse(rawOutput) as {
      detectedLang?: string;
      translations?: Record<
        string,
        {
          name?: string;
          address?: string;
          hours?: string;
          note?: string;
          tags?: string[];
        }
      >;
    };

    const detectedLang: SupportedLang =
      parsed.detectedLang && SUPPORTED_LANG_SET.has(parsed.detectedLang)
        ? (parsed.detectedLang as SupportedLang)
        : input.sourceLang === 'auto'
          ? 'ko'
          : input.sourceLang;

    const translationsMap: Partial<
      Record<SupportedLang, Omit<BusinessTranslationRecord, 'lang' | 'translatedAt'>>
    > = {};

    for (const lang of SUPPORTED_LANGS) {
      const entry = parsed.translations?.[lang];
      const safeName = sanitizeOptionalString(entry?.name, 80) ?? input.name;
      const safeAddress = input.address
        ? sanitizeOptionalString(entry?.address, 160) ?? input.address
        : undefined;
      const safeHours = input.hours
        ? sanitizeOptionalString(entry?.hours, 80) ?? input.hours
        : undefined;
      const safeNote = input.note
        ? sanitizeOptionalString(entry?.note, 200) ?? input.note
        : undefined;
      const safeTags = sanitizeTags(entry?.tags);

      translationsMap[lang] = {
        name: safeName,
        address: safeAddress,
        hours: safeHours,
        note: safeNote,
        tags: safeTags.length > 0 ? safeTags : input.tags,
      };
    }

    // Preserve exact source text for the detected/selected source language (keep AI tags if admin left tags empty)
    const existingSourceEntry = translationsMap[detectedLang];
    translationsMap[detectedLang] = {
      name: input.name,
      address: input.address,
      hours: input.hours,
      note: input.note,
      tags: input.tags.length > 0 ? input.tags : existingSourceEntry?.tags ?? [],
    };

    return {
      status: 'ok',
      detectedLang,
      translations: translationsMap,
    };
  } catch (error) {
    const status = (error as { status?: number })?.status;
    console.error('Business AI translation error:', error);
    if (status === 429) {
      return { status: 'failed', error: 'AI 요청 한도에 도달했습니다. 잠시 후 재번역해 주세요.' };
    }
    if (status === 401 || status === 403) {
      return {
        status: 'failed',
        error: 'GEMINI_API_KEY 권한을 확인해 주세요. Settings > Secrets 패널에서 확인할 수 있습니다.',
      };
    }
    return { status: 'failed', error: 'AI 자동 번역 중 오류가 발생했습니다. 잠시 후 재번역해 주세요.' };
  }
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string): boolean {
  const envPw = getEnvAdminPassword();
  if (envPw) {
    return safeEqualText(password, envPw);
  }
  const stored = readAdminAuth();
  if (!stored) return false;
  const candidate = crypto.scryptSync(password, stored.salt, 64);
  const target = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== target.length) return false;
  return crypto.timingSafeEqual(candidate, target);
}

function createSessionToken(): string {
  const now = Date.now();
  for (const [token, exp] of adminSessions.entries()) {
    if (exp <= now) adminSessions.delete(token);
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, now + SESSION_TTL_MS);
  return token;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+([a-f0-9]{64})$/i);
  return match ? match[1] : null;
}

function isTokenValid(token: string | null): boolean {
  if (!token) return false;
  const exp = adminSessions.get(token);
  if (!exp) return false;
  if (exp <= Date.now()) {
    adminSessions.delete(token);
    return false;
  }
  return true;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  const requireAdmin: express.RequestHandler = (req, res, next) => {
    const token = extractBearerToken(req);
    if (!isTokenValid(token)) {
      res.status(401).json({ error: '관리자 로그인이 필요합니다.' });
      return;
    }
    next();
  };

  // --- Public Business Directory API (Localized from SQLite) ---
  app.get('/api/businesses', (req, res) => {
    const lang = normalizePublicLang(req.query.lang);
    const list = listPublicBusinesses(lang);
    res.json({ lang, businesses: list });
  });

  // --- Admin Auth API ---
  app.get('/api/admin/status', (req, res) => {
    const envConfigured = Boolean(getEnvAdminPassword());
    const hasStoredHash = Boolean(readAdminAuth());
    const authenticated = isTokenValid(extractBearerToken(req));
    res.json({
      envConfigured,
      needsSetup: !envConfigured && !hasStoredHash,
      authenticated,
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    if (getEnvAdminPassword()) {
      res.status(409).json({ error: '이미 서버 환경 변수로 관리자 비밀번호가 설정되어 있습니다.' });
      return;
    }
    if (readAdminAuth()) {
      res.status(409).json({ error: '이미 관리자 비밀번호가 설정되어 있습니다. 로그인해 주세요.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: '비밀번호는 6자 이상 100자 이하로 입력해 주세요.' });
      return;
    }
    const { salt, hash } = hashPassword(password);
    writeAdminAuth(salt, hash, Date.now());
    const token = createSessionToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const envConfigured = Boolean(getEnvAdminPassword());
    if (!envConfigured && !readAdminAuth()) {
      res.status(400).json({ error: '먼저 관리자 비밀번호를 설정해 주세요.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !verifyPassword(password)) {
      res.status(401).json({ error: '비밀번호가 올바르지 않습니다.' });
      return;
    }
    const token = createSessionToken();
    res.json({ token });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) adminSessions.delete(token);
    res.json({ ok: true });
  });

  // --- Protected Admin Business CRUD + AI Translation API ---
  app.get('/api/admin/businesses', requireAdmin, (_req, res) => {
    res.json({ businesses: listAdminBusinesses() });
  });

  app.post('/api/businesses', requireAdmin, async (req, res) => {
    const name = sanitizeOptionalString(req.body?.name, 80);
    const category = typeof req.body?.category === 'string' ? req.body.category : '';

    if (!name) {
      res.status(400).json({ error: '업체명을 입력해 주세요.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(400).json({ error: '올바른 분류를 선택해 주세요.' });
      return;
    }

    const mapCheck = sanitizeMapUrl(req.body?.mapUrl);
    if (mapCheck.error) {
      res.status(400).json({ error: mapCheck.error });
      return;
    }

    const phone = sanitizeOptionalString(req.body?.phone, 40);
    const address = sanitizeOptionalString(req.body?.address, 160);
    const hours = sanitizeOptionalString(req.body?.hours, 80);
    const note = sanitizeOptionalString(req.body?.note, 200);
    const tags = sanitizeTags(req.body?.tags);
    const requestedSourceLang = normalizeSourceLang(req.body?.sourceLang);
    const autoTranslate = req.body?.autoTranslate !== false;
    const pinned = Boolean(req.body?.pinned);

    const id = `biz-${crypto.randomBytes(6).toString('hex')}`;
    const now = Date.now();
    const initialLang: SupportedLang =
      requestedSourceLang === 'auto' ? 'ko' : requestedSourceLang;

    db.prepare(`
      INSERT INTO businesses
        (id, name, category, source_lang, phone, address, hours, note, tags_json, map_url, pinned, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      name,
      category,
      initialLang,
      phone ?? null,
      address ?? null,
      hours ?? null,
      note ?? null,
      JSON.stringify(tags),
      mapCheck.url ?? null,
      pinned ? 1 : 0,
      now,
      now
    );

    // Save source entry immediately
    saveTranslationMap(
      id,
      {
        [initialLang]: { name, address, hours, note, tags },
      },
      now
    );

    let translationStatus: 'ok' | 'skipped' | 'failed' = 'skipped';
    let translationError: string | undefined;

    if (autoTranslate) {
      const tr = await translateBusinessFields({
        name,
        category,
        address,
        hours,
        note,
        tags,
        sourceLang: requestedSourceLang,
      });

      if (tr.status === 'ok' && tr.translations) {
        const finalSourceLang = tr.detectedLang ?? initialLang;
        const sourceTagsToStore =
          tags.length > 0 ? tags : tr.translations[finalSourceLang]?.tags ?? [];
        if (finalSourceLang !== initialLang || tags.length !== sourceTagsToStore.length) {
          db.prepare('UPDATE businesses SET source_lang = ?, tags_json = ? WHERE id = ?').run(
            finalSourceLang,
            JSON.stringify(sourceTagsToStore),
            id
          );
        }
        saveTranslationMap(id, tr.translations, Date.now());
        translationStatus = 'ok';
      } else {
        translationStatus = 'failed';
        translationError = tr.error;
      }
    }

    const all = listAdminBusinesses();
    const created = all.find((b) => b.id === id);
    res.status(201).json({
      business: created,
      businesses: all,
      translationStatus,
      translationError,
    });
  });

  app.put('/api/businesses/:id', requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
      res.status(400).json({ error: '잘못된 업체 ID입니다.' });
      return;
    }

    const existing = getBusinessRowById(id);
    if (!existing) {
      res.status(404).json({ error: '업체를 찾을 수 없습니다.' });
      return;
    }

    const name =
      req.body?.name !== undefined ? sanitizeOptionalString(req.body.name, 80) : existing.name;
    const category =
      req.body?.category !== undefined ? String(req.body.category) : existing.category;

    if (!name) {
      res.status(400).json({ error: '업체명을 입력해 주세요.' });
      return;
    }
    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(400).json({ error: '올바른 분류를 선택해 주세요.' });
      return;
    }

    let mapUrl: string | null = existing.map_url;
    if (req.body?.mapUrl !== undefined) {
      const mapCheck = sanitizeMapUrl(req.body.mapUrl);
      if (mapCheck.error) {
        res.status(400).json({ error: mapCheck.error });
        return;
      }
      mapUrl = mapCheck.url ?? null;
    }

    const phone =
      req.body?.phone !== undefined
        ? sanitizeOptionalString(req.body.phone, 40) ?? null
        : existing.phone;
    const address =
      req.body?.address !== undefined
        ? sanitizeOptionalString(req.body.address, 160) ?? null
        : existing.address;
    const hours =
      req.body?.hours !== undefined
        ? sanitizeOptionalString(req.body.hours, 80) ?? null
        : existing.hours;
    const note =
      req.body?.note !== undefined
        ? sanitizeOptionalString(req.body.note, 200) ?? null
        : existing.note;
    const existingTags = parseTagsJson(existing.tags_json);
    const tags = req.body?.tags !== undefined ? sanitizeTags(req.body.tags) : existingTags;
    const pinned = req.body?.pinned !== undefined ? (req.body.pinned ? 1 : 0) : existing.pinned;
    const requestedSourceLang =
      req.body?.sourceLang !== undefined
        ? normalizeSourceLang(req.body.sourceLang)
        : normalizeSourceLang(existing.source_lang);
    const savedSourceLang: SupportedLang =
      requestedSourceLang === 'auto'
        ? normalizePublicLang(existing.source_lang)
        : requestedSourceLang;

    const textChanged =
      name !== existing.name ||
      category !== existing.category ||
      (address ?? '') !== (existing.address ?? '') ||
      (hours ?? '') !== (existing.hours ?? '') ||
      (note ?? '') !== (existing.note ?? '') ||
      JSON.stringify(tags) !== JSON.stringify(existingTags) ||
      (req.body?.sourceLang !== undefined &&
        requestedSourceLang !== 'auto' &&
        requestedSourceLang !== existing.source_lang);

    const autoTranslate = req.body?.autoTranslate !== false;
    const shouldRetranslate = Boolean(req.body?.retranslate) || (textChanged && autoTranslate);
    const now = Date.now();

    db.prepare(`
      UPDATE businesses
      SET name = ?, category = ?, source_lang = ?, phone = ?, address = ?, hours = ?, note = ?,
          tags_json = ?, map_url = ?, pinned = ?, updated_at = ?
      WHERE id = ?
    `).run(
      name,
      category,
      savedSourceLang,
      phone,
      address,
      hours,
      note,
      JSON.stringify(tags),
      mapUrl,
      pinned,
      now,
      id
    );

    if (textChanged) {
      saveTranslationMap(
        id,
        {
          [savedSourceLang]: {
            name,
            address: address ?? undefined,
            hours: hours ?? undefined,
            note: note ?? undefined,
            tags,
          },
        },
        now
      );
    }

    let translationStatus: 'ok' | 'skipped' | 'failed' = 'skipped';
    let translationError: string | undefined;

    if (shouldRetranslate) {
      const tr = await translateBusinessFields({
        name,
        category,
        address: address ?? undefined,
        hours: hours ?? undefined,
        note: note ?? undefined,
        tags,
        sourceLang: requestedSourceLang,
      });

      if (tr.status === 'ok' && tr.translations) {
        const finalSourceLang = tr.detectedLang ?? savedSourceLang;
        const sourceTagsToStore =
          tags.length > 0 ? tags : tr.translations[finalSourceLang]?.tags ?? [];
        db.prepare('UPDATE businesses SET source_lang = ?, tags_json = ?, updated_at = ? WHERE id = ?').run(
          finalSourceLang,
          JSON.stringify(sourceTagsToStore),
          Date.now(),
          id
        );
        saveTranslationMap(id, tr.translations, Date.now());
        translationStatus = 'ok';
      } else {
        translationStatus = 'failed';
        translationError = tr.error;
      }
    }

    const all = listAdminBusinesses();
    const updated = all.find((b) => b.id === id);
    res.json({
      business: updated,
      businesses: all,
      translationStatus,
      translationError,
    });
  });

  app.post('/api/businesses/:id/retranslate', requireAdmin, async (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
      res.status(400).json({ error: '잘못된 업체 ID입니다.' });
      return;
    }

    const existing = getBusinessRowById(id);
    if (!existing) {
      res.status(404).json({ error: '업체를 찾을 수 없습니다.' });
      return;
    }

    const tags = parseTagsJson(existing.tags_json);
    const sourceLang = normalizeSourceLang(existing.source_lang);
    const tr = await translateBusinessFields({
      name: existing.name,
      category: existing.category,
      address: existing.address ?? undefined,
      hours: existing.hours ?? undefined,
      note: existing.note ?? undefined,
      tags,
      sourceLang,
    });

    if (tr.status !== 'ok' || !tr.translations) {
      res.status(502).json({
        error: tr.error ?? 'AI 재번역에 실패했습니다.',
      });
      return;
    }

    const finalSourceLang = tr.detectedLang ?? normalizePublicLang(existing.source_lang);
    const sourceTagsToStore =
      tags.length > 0 ? tags : tr.translations[finalSourceLang]?.tags ?? [];

    db.prepare('UPDATE businesses SET source_lang = ?, tags_json = ?, updated_at = ? WHERE id = ?').run(
      finalSourceLang,
      JSON.stringify(sourceTagsToStore),
      Date.now(),
      id
    );
    saveTranslationMap(id, tr.translations, Date.now());

    const all = listAdminBusinesses();
    const updated = all.find((b) => b.id === id);
    res.json({
      business: updated,
      businesses: all,
      translationStatus: 'ok',
    });
  });

  app.delete('/api/businesses/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{3,40}$/.test(id)) {
      res.status(400).json({ error: '잘못된 업체 ID입니다.' });
      return;
    }

    const result = db.prepare('DELETE FROM businesses WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: '업체를 찾을 수 없습니다.' });
      return;
    }

    res.json({ ok: true, businesses: listAdminBusinesses() });
  });

  app.post('/api/translate', async (req, res) => {
    try {
      const rawText = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
      const fromLang = typeof req.body?.fromLang === 'string' ? req.body.fromLang : 'auto';
      const toLang = typeof req.body?.toLang === 'string' ? req.body.toLang : 'lo';

      if (!rawText) {
        res.status(400).json({ error: '번역할 문장을 입력해 주세요.' });
        return;
      }

      if (rawText.length > 1000) {
        res.status(400).json({ error: '한 번에 최대 1,000자까지 번역할 수 있습니다.' });
        return;
      }

      if (!LANG_NAME_MAP[fromLang] || !LANG_NAME_MAP[toLang] || toLang === 'auto') {
        res.status(400).json({ error: '지원하지 않는 언어 선택입니다.' });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: '번역 API 키가 설정되어 있지 않습니다. Settings > Secrets에서 GEMINI_API_KEY를 확인해 주세요.',
        });
        return;
      }

      const targetLabel = LANG_NAME_MAP[toLang];
      const sourceLabel = LANG_NAME_MAP[fromLang];

      const systemInstruction =
        'You are a natural, accurate real-world translator focused on daily conversation and travel across Korea, Laos, China, Thailand, Vietnam, Japan, and English-speaking countries. ' +
        'Translate idiomatically and concisely. ' +
        'Provide a helpful phonetic pronunciation guide in Korean Hangul (if source or target involves Korean) or Romanized latin script (for other pairings) when the target language is Lao, Thai, Chinese, Japanese, or Korean; leave pronunciation empty if unnecessary (e.g., plain English). ' +
        'Return strictly valid JSON matching the requested schema.';

      const userPrompt =
        fromLang === 'auto'
          ? `Detect the language of the text below and translate it into ${targetLabel}.\n\nText:\n${rawText}`
          : `Translate the following text from ${sourceLabel} into ${targetLabel}.\n\nText:\n${rawText}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: userPrompt,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: 'minimal' },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              translation: {
                type: 'string',
                description: 'The natural, accurate translated text.',
              },
              pronunciation: {
                type: 'string',
                description:
                  'Concise phonetic reading guide (e.g. Hangul reading or Romanization), or empty string if not needed.',
              },
              detectedLang: {
                type: 'string',
                description: 'Detected ISO 639-1 language code such as ko, lo, en, zh, ja, vi, th.',
              },
            },
            required: ['translation', 'pronunciation', 'detectedLang'],
          },
        },
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: '번역 결과를 받지 못했습니다. 다시 시도해 주세요.' });
        return;
      }

      const parsed = JSON.parse(rawOutput) as {
        translation?: string;
        pronunciation?: string;
        detectedLang?: string;
      };

      res.json({
        translation: parsed.translation ?? rawOutput,
        pronunciation: parsed.pronunciation ?? '',
        detectedLang: parsed.detectedLang ?? fromLang,
      });
    } catch (error) {
      const status = (error as { status?: number })?.status;
      console.error('Translation API error:', error);
      if (status === 429) {
        res.status(429).json({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(status).json({
          error: 'API 키 권한을 확인해 주세요. Settings > Secrets 패널에서 확인할 수 있습니다.',
        });
        return;
      }
      res.status(500).json({ error: '번역 중 오류가 발생했습니다. 다시 시도해 주세요.' });
    }
  });

  const httpServer = http.createServer(app);

  if (!isProd) {
    process.env.DISABLE_HMR = process.env.DISABLE_HMR ?? 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MoaRates server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

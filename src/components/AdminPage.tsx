import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Languages,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { BusinessCategory, BusinessPlace, LanguageCode } from '../types/currency';

interface AdminPageProps {
  onNavigateHome: () => void;
}

interface AdminStatus {
  envConfigured: boolean;
  needsSetup: boolean;
  authenticated: boolean;
}

const CATEGORIES: { value: BusinessCategory; label: string }[] = [
  { value: 'exchange', label: '환전' },
  { value: 'food', label: '맛집' },
  { value: 'cafe', label: '카페' },
  { value: 'medical', label: '병원' },
  { value: 'hotel', label: '숙소' },
  { value: 'etc', label: '기타' },
];

const CATEGORY_LABEL_MAP: Record<BusinessCategory, string> = {
  exchange: '환전',
  food: '맛집',
  cafe: '카페',
  medical: '병원',
  hotel: '숙소',
  etc: '기타',
};

const SOURCE_LANG_OPTIONS: { value: LanguageCode | 'auto'; label: string }[] = [
  { value: 'auto', label: '자동 감지' },
  { value: 'ko', label: '한국어' },
  { value: 'en', label: 'English' },
  { value: 'lo', label: 'ລາວ (라오어)' },
  { value: 'zh', label: '中文' },
  { value: 'ja', label: '日本語' },
  { value: 'vi', label: 'Tiếng Việt' },
  { value: 'th', label: 'ไทย' },
];

const PREVIEW_LANGS: { code: LanguageCode; short: string }[] = [
  { code: 'ko', short: '한국어' },
  { code: 'en', short: 'EN' },
  { code: 'lo', short: 'ລາວ' },
  { code: 'zh', short: '中文' },
  { code: 'ja', short: '日本語' },
  { code: 'vi', short: 'VI' },
  { code: 'th', short: 'ไทย' },
];

function getSafeExternalUrl(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigateHome }) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    envConfigured: false,
    needsSetup: false,
    authenticated: false,
  });

  // Strictly kept in React memory only (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);

  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [businesses, setBusinesses] = useState<BusinessPlace[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [formSourceLang, setFormSourceLang] = useState<LanguageCode | 'auto'>('auto');
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<BusinessCategory>('exchange');
  const [formPhone, setFormPhone] = useState('');
  const [formHours, setFormHours] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formNote, setFormNote] = useState('');
  const [formTags, setFormTags] = useState('');
  const [formMapUrl, setFormMapUrl] = useState('');
  const [formPinned, setFormPinned] = useState(false);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [retranslatingId, setRetranslatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [previewLangByBiz, setPreviewLangByBiz] = useState<Record<string, LanguageCode>>({});

  const showNotice = useCallback((type: 'success' | 'warning' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  const resetForm = useCallback(() => {
    setEditingId(null);
    setFormSourceLang('auto');
    setFormName('');
    setFormCategory('exchange');
    setFormPhone('');
    setFormHours('');
    setFormAddress('');
    setFormNote('');
    setFormTags('');
    setFormMapUrl('');
    setFormPinned(false);
    setAutoTranslate(true);
  }, []);

  const fetchStatus = useCallback(async () => {
    setStatusLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/status', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as AdminStatus;
      setAdminStatus(data);
    } catch {
      setAuthError('관리자 상태를 확인하지 못했습니다.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const handleUnauthorized = useCallback(() => {
    setToken(null);
    setPasswordInput('');
    setConfirmPasswordInput('');
    setAuthError('세션이 만료되었습니다. 다시 로그인해 주세요.');
    fetchStatus();
  }, [fetchStatus]);

  const fetchBusinesses = useCallback(async () => {
    if (!token) return;
    setListLoading(true);
    try {
      const res = await fetch('/api/admin/businesses', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { businesses?: BusinessPlace[] };
      setBusinesses(Array.isArray(data.businesses) ? data.businesses : []);
    } catch {
      showNotice('error', '업체 목록을 불러오지 못했습니다.');
    } finally {
      setListLoading(false);
    }
  }, [token, handleUnauthorized, showNotice]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (token) {
      fetchBusinesses();
    }
  }, [token, fetchBusinesses]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (passwordInput.length < 6) {
      setAuthError('비밀번호는 6자 이상 입력해 주세요.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? '초기 비밀번호 설정에 실패했습니다.');
        if (res.status === 409) {
          fetchStatus();
        }
        return;
      }
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAdminStatus((prev) => ({ ...prev, needsSetup: false, authenticated: true }));
      setToken(data.token);
      showNotice('success', '관리자 비밀번호가 설정되었습니다.');
    } catch {
      setAuthError('서버와 통신하지 못했습니다.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!passwordInput) {
      setAuthError('비밀번호를 입력해 주세요.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? '로그인에 실패했습니다.');
        return;
      }
      setPasswordInput('');
      setAdminStatus((prev) => ({ ...prev, authenticated: true }));
      setToken(data.token);
      setNotice(null);
    } catch {
      setAuthError('서버와 통신하지 못했습니다.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const activeToken = token;
    setToken(null);
    resetForm();
    setNotice(null);
    if (activeToken) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${activeToken}` },
        });
      } catch {
        // ignore network errors during logout
      }
    }
    fetchStatus();
  };

  const handleStartEdit = (place: BusinessPlace) => {
    setEditingId(place.id);
    setFormSourceLang(place.sourceLang ?? 'ko');
    setFormName(place.name);
    setFormCategory(place.category);
    setFormPhone(place.phone ?? '');
    setFormHours(place.hours ?? '');
    setFormAddress(place.address ?? '');
    setFormNote(place.note ?? '');
    setFormTags((place.tags ?? []).join(', '));
    setFormMapUrl(place.mapUrl ?? '');
    setFormPinned(Boolean(place.pinned));
    setAutoTranslate(true);
    setNotice(null);
  };

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    const trimmedName = formName.trim();
    if (!trimmedName) {
      showNotice('error', '업체명을 입력해 주세요.');
      return;
    }

    const trimmedMapUrl = formMapUrl.trim();
    if (trimmedMapUrl && !getSafeExternalUrl(trimmedMapUrl)) {
      showNotice('error', '지도 링크는 http:// 또는 https:// 주소만 입력할 수 있습니다.');
      return;
    }

    setSaving(true);
    setNotice(null);

    try {
      const payload = {
        name: trimmedName,
        category: formCategory,
        sourceLang: formSourceLang,
        phone: formPhone.trim(),
        hours: formHours.trim(),
        address: formAddress.trim(),
        note: formNote.trim(),
        tags: formTags.trim(),
        mapUrl: trimmedMapUrl,
        pinned: formPinned,
        autoTranslate,
      };

      const url = editingId ? `/api/businesses/${editingId}` : '/api/businesses';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json()) as {
        business?: BusinessPlace;
        businesses?: BusinessPlace[];
        translationStatus?: 'ok' | 'skipped' | 'failed';
        translationError?: string;
        error?: string;
      };

      if (!res.ok) {
        showNotice('error', data.error ?? '저장에 실패했습니다.');
        return;
      }

      if (Array.isArray(data.businesses)) {
        setBusinesses(data.businesses);
      } else {
        fetchBusinesses();
      }

      if (data.business?.id) {
        setExpandedId(data.business.id);
      }

      if (data.translationStatus === 'ok') {
        showNotice(
          'success',
          editingId
            ? '업체 정보와 7개 언어 AI 번역을 SQLite DB에 업데이트했습니다.'
            : '새 업체와 7개 언어 AI 번역을 SQLite DB에 저장했습니다.'
        );
      } else if (data.translationStatus === 'failed') {
        showNotice(
          'warning',
          `원본은 SQLite DB에 저장되었으나 AI 번역에 실패했습니다: ${data.translationError ?? '잠시 후 재번역을 눌러 주세요.'}`
        );
      } else {
        showNotice(
          'success',
          editingId ? '업체 정보를 수정했습니다.' : '새 업체를 SQLite DB에 등록했습니다.'
        );
      }
      resetForm();
    } catch {
      showNotice('error', '서버와 통신하지 못했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleRetranslate = async (place: BusinessPlace) => {
    if (!token) return;
    setRetranslatingId(place.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/businesses/${place.id}/retranslate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json()) as { businesses?: BusinessPlace[]; error?: string };
      if (!res.ok) {
        showNotice('error', data.error ?? 'AI 재번역에 실패했습니다.');
        return;
      }
      if (Array.isArray(data.businesses)) {
        setBusinesses(data.businesses);
      }
      setExpandedId(place.id);
      showNotice('success', `'${place.name}' 업체의 7개 언어 AI 번역을 다시 저장했습니다.`);
    } catch {
      showNotice('error', '서버와 통신하지 못했습니다.');
    } finally {
      setRetranslatingId(null);
    }
  };

  const handleTogglePin = async (place: BusinessPlace) => {
    if (!token) return;
    setBusyId(place.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/businesses/${place.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ pinned: !place.pinned, autoTranslate: false }),
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json()) as { businesses?: BusinessPlace[]; error?: string };
      if (!res.ok) {
        showNotice('error', data.error ?? '상단 고정 변경에 실패했습니다.');
        return;
      }
      if (Array.isArray(data.businesses)) {
        setBusinesses(data.businesses);
      }
    } catch {
      showNotice('error', '서버와 통신하지 못했습니다.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (place: BusinessPlace) => {
    if (!token) return;
    setBusyId(place.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/businesses/${place.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        handleUnauthorized();
        return;
      }

      const data = (await res.json()) as { businesses?: BusinessPlace[]; error?: string };
      if (!res.ok) {
        showNotice('error', data.error ?? '삭제에 실패했습니다.');
        return;
      }

      if (editingId === place.id) {
        resetForm();
      }
      if (Array.isArray(data.businesses)) {
        setBusinesses(data.businesses);
      } else {
        setBusinesses((prev) => prev.filter((b) => b.id !== place.id));
      }
      showNotice('success', `'${place.name}' 업체를 삭제했습니다.`);
    } catch {
      showNotice('error', '서버와 통신하지 못했습니다.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="h-[100dvh] w-full overflow-y-auto px-3 py-4 sm:py-8">
      <div className="max-w-5xl mx-auto space-y-4 pb-8">
        {/* Header Bar */}
        <header className="clay-tray rounded-[26px] px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo.png"
              alt="모아환율"
              className="w-9 h-9 rounded-xl shadow-[2px_3px_8px_rgba(148,163,184,0.35)] object-cover shrink-0"
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-800 truncate">
                모아환율 업체 관리자
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                한 언어로 등록하면 AI가 7개 언어로 번역해 SQLite DB에 저장합니다
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onNavigateHome}
              className="clay-tile h-9 px-3 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5 whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>앱으로</span>
            </button>

            {token && (
              <button
                type="button"
                onClick={handleLogout}
                className="clay-key-op h-9 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>로그아웃</span>
              </button>
            )}
          </div>
        </header>

        {/* Auth Gate */}
        {!token ? (
          <div className="max-w-md mx-auto pt-6 sm:pt-12">
            <div className="clay-tray rounded-[28px] p-6 space-y-5">
              {statusLoading ? (
                <div className="py-10 flex flex-col items-center gap-2 text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-[#5874F5]" />
                  <p className="text-xs">관리자 상태를 확인하는 중...</p>
                </div>
              ) : adminStatus.needsSetup ? (
                <form onSubmit={handleSetupSubmit} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl clay-gradient-blue text-white flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-800">초기 관리자 비밀번호 설정</h2>
                      <p className="text-xs text-slate-500">
                        최초 1회 비밀번호를 등록하면 이후 로그인에 사용됩니다.
                      </p>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                      {authError}
                    </div>
                  )}

                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        새 비밀번호 (6자 이상)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="관리자 비밀번호 입력"
                        className="clay-tile w-full rounded-xl px-3 py-2.5 text-sm text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        비밀번호 확인
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPasswordInput}
                        onChange={(e) => setConfirmPasswordInput(e.target.value)}
                        placeholder="비밀번호 다시 입력"
                        className="clay-tile w-full rounded-xl px-3 py-2.5 text-sm text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="clay-gradient-warm text-white w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>비밀번호 설정 및 시작하기</span>
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl clay-gradient-blue text-white flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-800">관리자 로그인</h2>
                      <p className="text-xs text-slate-500">
                        업체 등록·수정·삭제를 위해 비밀번호를 입력해 주세요.
                      </p>
                    </div>
                  </div>

                  {authError && (
                    <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                      {authError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      비밀번호
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="관리자 비밀번호 입력"
                      className="clay-tile w-full rounded-xl px-3 py-2.5 text-sm text-slate-800 focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="clay-gradient-blue text-white w-full py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>로그인</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Status Notice */}
            {notice && (
              <div
                className={`rounded-2xl px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 ${
                  notice.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                    : notice.type === 'warning'
                      ? 'bg-amber-50 border border-amber-200 text-amber-800'
                      : 'bg-rose-50 border border-rose-200 text-rose-700'
                }`}
              >
                <span>{notice.text}</span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  aria-label="닫기"
                  className="opacity-70 hover:opacity-100 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Main Two-Column Admin Console */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left: Create / Edit Business Form */}
              <form
                onSubmit={handleSaveBusiness}
                className="lg:col-span-5 clay-tray rounded-[26px] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-1.5">
                    {editingId ? (
                      <>
                        <Pencil className="w-4 h-4 text-[#5874F5]" />
                        <span>업체 정보 수정</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4 text-[#5874F5]" />
                        <span>새 업체 등록</span>
                      </>
                    )}
                  </h2>

                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      취소
                    </button>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        작성 언어
                      </label>
                      <select
                        value={formSourceLang}
                        onChange={(e) => setFormSourceLang(e.target.value as LanguageCode | 'auto')}
                        className="clay-tile w-full rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer"
                      >
                        {SOURCE_LANG_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        영업시간
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={formHours}
                        onChange={(e) => setFormHours(e.target.value)}
                        placeholder="09:00 - 21:00"
                        className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      업체명 *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="예: 비엔티안 중앙 환전소"
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      분류
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CATEGORIES.map((cat) => (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => setFormCategory(cat.value)}
                          className={`py-1.5 rounded-xl text-[11px] font-semibold transition-all ${
                            formCategory === cat.value
                              ? 'clay-gradient-blue text-white'
                              : 'clay-tile text-slate-600'
                          }`}
                        >
                          {cat.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      전화번호
                    </label>
                    <input
                      type="tel"
                      maxLength={40}
                      value={formPhone}
                      onChange={(e) => setFormPhone(e.target.value)}
                      placeholder="+856 20 1234 5678"
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs font-num text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      주소 / 위치
                    </label>
                    <input
                      type="text"
                      maxLength={160}
                      value={formAddress}
                      onChange={(e) => setFormAddress(e.target.value)}
                      placeholder="예: 비엔티안 메콩강 야시장 근처"
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      설명 / 메모
                    </label>
                    <textarea
                      rows={2}
                      maxLength={200}
                      value={formNote}
                      onChange={(e) => setFormNote(e.target.value)}
                      placeholder="예: 원화·달러 우대, 한국어 상담 가능"
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none resize-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      태그 (쉼표로 구분 · 비워두면 AI 자동 추천)
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={formTags}
                      onChange={(e) => setFormTags(e.target.value)}
                      placeholder="예: 우대환율, 한국어, 메콩강"
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      지도 링크 (선택, http/https)
                    </label>
                    <input
                      type="url"
                      maxLength={400}
                      value={formMapUrl}
                      onChange={(e) => setFormMapUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="clay-tile w-full rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5 pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={autoTranslate}
                        onChange={(e) => setAutoTranslate(e.target.checked)}
                        className="w-4 h-4 accent-[#5874F5] rounded"
                      />
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-[#5874F5]" />
                        <span>AI로 7개 언어 자동 번역·태그 저장</span>
                      </span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formPinned}
                        onChange={(e) => setFormPinned(e.target.checked)}
                        className="w-4 h-4 accent-[#5874F5] rounded"
                      />
                      <span className="text-xs font-semibold text-slate-700">상단 고정 추천 업체로 표시</span>
                    </label>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="clay-gradient-warm text-white w-full py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>{autoTranslate ? 'AI 번역 및 DB 저장 중...' : '저장 중...'}</span>
                    </>
                  ) : (
                    <span>{editingId ? '수정 저장' : '업체 등록'}</span>
                  )}
                </button>
              </form>

              {/* Right: Registered Businesses List */}
              <section className="lg:col-span-7 clay-tray rounded-[26px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                    <Store className="w-4 h-4 text-[#5874F5]" />
                    <span>등록된 업체</span>
                    <span className="text-xs font-num font-bold text-[#5874F5]">
                      {businesses.length}
                    </span>
                  </h2>

                  <button
                    type="button"
                    onClick={fetchBusinesses}
                    disabled={listLoading}
                    aria-label="새로고침"
                    className="clay-tile h-8 px-2.5 rounded-xl text-[11px] font-semibold text-slate-600 flex items-center gap-1"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${listLoading ? 'animate-spin' : ''}`} />
                    <span>새로고침</span>
                  </button>
                </div>

                <div className="clay-cavity rounded-[20px] p-2.5 min-h-[260px]">
                  {listLoading && businesses.length === 0 ? (
                    <div className="h-[240px] flex flex-col items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="w-5 h-5 animate-spin text-[#5874F5]" />
                      <p className="text-xs">업체 목록을 불러오는 중...</p>
                    </div>
                  ) : businesses.length === 0 ? (
                    <div className="h-[240px] flex flex-col items-center justify-center text-center gap-2 text-slate-500 px-4">
                      <Store className="w-7 h-7 text-slate-300" />
                      <p className="text-xs font-semibold text-slate-700">등록된 업체가 없습니다</p>
                      <p className="text-[11px]">왼쪽 폼에서 첫 업체를 등록해 보세요.</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {businesses.map((place) => {
                        const safeMapHref = getSafeExternalUrl(place.mapUrl);
                        const isBusy = busyId === place.id;
                        const isRetranslating = retranslatingId === place.id;
                        const langCount = place.translatedLangs?.length ?? 0;
                        const isExpanded = expandedId === place.id;
                        const selectedPreviewLang: LanguageCode =
                          previewLangByBiz[place.id] ?? place.sourceLang ?? 'ko';
                        const previewData = place.translations?.[selectedPreviewLang];

                        return (
                          <article
                            key={place.id}
                            className={`rounded-[16px] p-3 space-y-2 ${
                              place.pinned ? 'clay-row-active' : 'clay-tile'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  {place.pinned && (
                                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                                  )}
                                  <h3 className="text-sm font-bold text-slate-800 truncate">
                                    {place.name}
                                  </h3>
                                  <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                                    {CATEGORY_LABEL_MAP[place.category] ?? place.category}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                                      langCount >= 7
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-amber-50 text-amber-700'
                                    }`}
                                  >
                                    {langCount}/7 언어
                                  </span>
                                </div>
                                {(place.hours || place.phone) && (
                                  <p className="text-[11px] text-slate-500 mt-0.5 truncate font-num">
                                    {[place.hours, place.phone].filter(Boolean).join(' · ')}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={isRetranslating || isBusy}
                                  onClick={() => handleRetranslate(place)}
                                  aria-label="AI 재번역"
                                  title="7개 언어 AI 재번역"
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5874F5] hover:bg-white/70 disabled:opacity-50"
                                >
                                  {isRetranslating ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Languages className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleTogglePin(place)}
                                  aria-label="상단 고정 토글"
                                  title="상단 고정"
                                  className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/70 disabled:opacity-50"
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      place.pinned
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-300'
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleStartEdit(place)}
                                  aria-label="수정"
                                  title="수정"
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-[#4F6EF7] hover:bg-white/70 disabled:opacity-50"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDelete(place)}
                                  aria-label="삭제"
                                  title="삭제"
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:text-rose-500 hover:bg-white/70 disabled:opacity-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {(place.address || place.note) && (
                              <div className="text-[11px] text-slate-600 space-y-0.5">
                                {place.address && <p className="truncate">{place.address}</p>}
                                {place.note && <p className="text-slate-500">{place.note}</p>}
                              </div>
                            )}

                            {place.tags && place.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold text-[#4F6EF7]">
                                {place.tags.map((tag) => (
                                  <span key={tag} className="bg-blue-50/90 px-2 py-0.5 rounded-md">
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <div className="flex items-center gap-2 text-[11px]">
                                {place.phone && (
                                  <a
                                    href={`tel:${place.phone.replace(/[^+\d]/g, '')}`}
                                    className="inline-flex items-center gap-1 font-semibold text-[#4F6EF7] hover:underline"
                                  >
                                    <Phone className="w-3 h-3" />
                                    <span>전화</span>
                                  </a>
                                )}
                                {safeMapHref && (
                                  <a
                                    href={safeMapHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-[#4F6EF7] hover:underline"
                                  >
                                    <MapPin className="w-3 h-3" />
                                    <span>지도</span>
                                  </a>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => setExpandedId(isExpanded ? null : place.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#4F6EF7]"
                              >
                                <Languages className="w-3 h-3" />
                                <span>번역 미리보기</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3 h-3" />
                                ) : (
                                  <ChevronDown className="w-3 h-3" />
                                )}
                              </button>
                            </div>

                            {isExpanded && (
                              <div className="pt-2 border-t border-slate-200/70 space-y-2">
                                <div className="flex flex-wrap gap-1">
                                  {PREVIEW_LANGS.map((l) => {
                                    const hasData = Boolean(place.translations?.[l.code]);
                                    const isActive = selectedPreviewLang === l.code;
                                    return (
                                      <button
                                        key={l.code}
                                        type="button"
                                        onClick={() =>
                                          setPreviewLangByBiz((prev) => ({
                                            ...prev,
                                            [place.id]: l.code,
                                          }))
                                        }
                                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                                          isActive
                                            ? 'clay-gradient-blue text-white'
                                            : hasData
                                              ? 'bg-white/80 text-slate-700'
                                              : 'bg-slate-100 text-slate-400'
                                        }`}
                                      >
                                        {l.short}
                                      </button>
                                    );
                                  })}
                                </div>

                                {previewData ? (
                                  <div className="rounded-xl bg-white/75 p-2.5 text-[11px] space-y-1 text-slate-700">
                                    <p className="font-bold text-slate-800">{previewData.name}</p>
                                    {previewData.hours && (
                                      <p className="text-slate-500 font-num">{previewData.hours}</p>
                                    )}
                                    {previewData.address && <p>{previewData.address}</p>}
                                    {previewData.note && (
                                      <p className="text-slate-600">{previewData.note}</p>
                                    )}
                                    {previewData.tags.length > 0 && (
                                      <div className="flex flex-wrap gap-1 pt-0.5 text-[10px] font-semibold text-[#4F6EF7]">
                                        {previewData.tags.map((tag) => (
                                          <span key={tag} className="bg-blue-50 px-1.5 py-0.5 rounded">
                                            #{tag}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                                    <span>이 언어 번역이 아직 없습니다.</span>
                                    <button
                                      type="button"
                                      disabled={isRetranslating}
                                      onClick={() => handleRetranslate(place)}
                                      className="font-semibold text-[#4F6EF7] hover:underline"
                                    >
                                      AI 번역 실행
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

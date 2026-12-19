import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  X,
} from 'lucide-react';
import { LanguageCode } from '../types/currency';

interface TranslatorViewProps {
  language: LanguageCode;
}

type TranslateLangCode = 'auto' | LanguageCode;

interface LangOption {
  code: TranslateLangCode;
  shortLabel: string;
}

const TRANSLATE_LANGS: LangOption[] = [
  { code: 'auto', shortLabel: '자동' },
  { code: 'ko', shortLabel: '한국어' },
  { code: 'lo', shortLabel: '라오스어' },
  { code: 'zh', shortLabel: '중국어' },
  { code: 'en', shortLabel: '영어' },
  { code: 'th', shortLabel: '태국어' },
  { code: 'vi', shortLabel: '베트남어' },
  { code: 'ja', shortLabel: '일본어' },
];

const QUICK_PHRASES: Record<LanguageCode, string[]> = {
  ko: ['얼마예요?', '조금 깎아주세요', '감사합니다', '화장실 어디예요?', '계산서 주세요', '맛있어요!'],
  en: ['How much is it?', 'Discount please?', 'Thank you', 'Where is the restroom?', 'Check, please', 'Delicious!'],
  lo: ['ເທົ່າໃດ?', 'ຫຼຸດລາຄາໄດ້ບໍ່?', 'ຂອບໃຈ', 'ຫ້ອງນ້ຳຢູ່ໃສ?', 'ເກັບເງິນແນ່', 'ແຊບຫຼາຍ!'],
  zh: ['多少钱？', '能便宜点吗？', '谢谢', '洗手间在哪里？', '结账', '很好吃！'],
  ja: ['いくらですか？', '安くなりますか？', 'ありがとう', 'トイレはどこ？', 'お会計お願いします', '美味しい！'],
  vi: ['Bao nhiêu tiền?', 'Giảm giá được không?', 'Cảm ơn', 'Nhà vệ sinh ở đâu?', 'Tính tiền', 'Rất ngon!'],
  th: ['ราคาเท่าไหร่?', 'ลดได้ไหม?', 'ขอบคุณ', 'ห้องน้ำอยู่ที่ไหน?', 'เก็บเงินด้วย', 'อร่อยมาก!'],
};

const UI_COPY: Record<
  LanguageCode,
  {
    inputPlaceholder: string;
    translating: string;
    resultEmpty: string;
    pronunciationLabel: string;
    copied: string;
    copy: string;
    retry: string;
    quickTitle: string;
  }
> = {
  ko: {
    inputPlaceholder: '입력하면 자동으로 번역됩니다',
    translating: '번역 중...',
    resultEmpty: '여기에 번역 결과가 표시됩니다',
    pronunciationLabel: '발음',
    copied: '복사됨',
    copy: '복사',
    retry: '다시 시도',
    quickTitle: '자주 쓰는 말',
  },
  en: {
    inputPlaceholder: 'Type to translate automatically',
    translating: 'Translating...',
    resultEmpty: 'Translation will appear here',
    pronunciationLabel: 'Reading',
    copied: 'Copied',
    copy: 'Copy',
    retry: 'Retry',
    quickTitle: 'Quick phrases',
  },
  lo: {
    inputPlaceholder: 'ພິມເພື່ອແປພາສາອັດຕະໂນມັດ',
    translating: 'ກຳລັງແປ...',
    resultEmpty: 'ຜົນການແປຈະສະແດງຢູ່ບ່ອນນີ້',
    pronunciationLabel: 'ຄຳອ່ານ',
    copied: 'ສຳເນົາແລ້ວ',
    copy: 'ສຳເນົາ',
    retry: 'ລອງໃໝ່',
    quickTitle: 'ປະໂຫຍກດ່ວນ',
  },
  zh: {
    inputPlaceholder: '输入内容即可自动翻译',
    translating: '翻译中...',
    resultEmpty: '翻译结果将显示在这里',
    pronunciationLabel: '发音',
    copied: '已复制',
    copy: '复制',
    retry: '重试',
    quickTitle: '常用语',
  },
  ja: {
    inputPlaceholder: '入力すると自動で翻訳されます',
    translating: '翻訳中...',
    resultEmpty: '翻訳結果がここに表示されます',
    pronunciationLabel: '読み方',
    copied: 'コピー済',
    copy: 'コピー',
    retry: '再試行',
    quickTitle: 'よく使う表現',
  },
  vi: {
    inputPlaceholder: 'Nhập để tự động dịch',
    translating: 'Đang dịch...',
    resultEmpty: 'Kết quả dịch sẽ hiển thị tại đây',
    pronunciationLabel: 'Phát âm',
    copied: 'Đã chép',
    copy: 'Chép',
    retry: 'Thử lại',
    quickTitle: 'Câu nhanh',
  },
  th: {
    inputPlaceholder: 'พิมพ์เพื่อแปลอัตโนมัติ',
    translating: 'กำลังแปล...',
    resultEmpty: 'คำแปลจะแสดงที่นี่',
    pronunciationLabel: 'คำอ่าน',
    copied: 'คัดลอกแล้ว',
    copy: 'คัดลอก',
    retry: 'ลองใหม่',
    quickTitle: 'วลีใช้บ่อย',
  },
};

const STORAGE_KEY_PAIR = 'moarates_translate_pair_v1';
const DEBOUNCE_MS = 550;

export const TranslatorView: React.FC<TranslatorViewProps> = ({ language }) => {
  const [fromLang, setFromLang] = useState<TranslateLangCode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_PAIR) || '{}');
      return saved.from ?? 'ko';
    } catch {
      return 'ko';
    }
  });
  const [toLang, setToLang] = useState<LanguageCode>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY_PAIR) || '{}');
      return saved.to ?? 'lo';
    } catch {
      return 'lo';
    }
  });

  const [inputText, setInputText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [pronunciation, setPronunciation] = useState('');
  const [detectedLang, setDetectedLang] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  const copy = UI_COPY[language] ?? UI_COPY.ko;
  const phrases = QUICK_PHRASES[language] ?? QUICK_PHRASES.ko;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PAIR, JSON.stringify({ from: fromLang, to: toLang }));
    } catch {
      // ignore
    }
  }, [fromLang, toLang]);

  const runTranslate = useCallback(
    async (text: string, src: TranslateLangCode, dst: LanguageCode) => {
      const query = text.trim();
      if (!query) {
        abortRef.current?.abort();
        setIsLoading(false);
        setTranslatedText('');
        setPronunciation('');
        setErrorMsg('');
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMsg('');

      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: query, fromLang: src, toLang: dst }),
          signal: controller.signal,
        });

        const data = (await res.json().catch(() => ({}))) as {
          translation?: string;
          pronunciation?: string;
          detectedLang?: string;
          error?: string;
        };

        if (!res.ok) {
          setErrorMsg(data.error || '번역 요청에 실패했습니다.');
          return;
        }

        setTranslatedText(data.translation ?? '');
        setPronunciation(data.pronunciation ?? '');
        setDetectedLang(data.detectedLang ?? '');
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
        setErrorMsg('네트워크 오류가 발생했습니다. 다시 시도해 주세요.');
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  // Automatic debounced translation when text or languages change
  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (!inputText.trim()) {
      abortRef.current?.abort();
      setIsLoading(false);
      setTranslatedText('');
      setPronunciation('');
      setErrorMsg('');
      return;
    }

    timerRef.current = window.setTimeout(() => {
      runTranslate(inputText, fromLang, toLang);
    }, DEBOUNCE_MS);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [inputText, fromLang, toLang, runTranslate]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleSwap = () => {
    const nextFrom: TranslateLangCode = toLang;
    const nextTo: LanguageCode =
      fromLang === 'auto'
        ? ((detectedLang && TRANSLATE_LANGS.some((l) => l.code === detectedLang && l.code !== 'auto')
            ? detectedLang
            : language) as LanguageCode)
        : fromLang;

    if (nextFrom === nextTo) return;
    setFromLang(nextFrom);
    setToLang(nextTo);

    if (translatedText) {
      setInputText(translatedText);
      setTranslatedText('');
      setPronunciation('');
    }
  };

  const handleCopy = async () => {
    if (!translatedText) return;
    try {
      await navigator.clipboard.writeText(translatedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleQuickPhrase = (phrase: string) => {
    const srcForPhrase: TranslateLangCode = language;
    const dstForPhrase: LanguageCode = toLang === language ? (language === 'lo' ? 'ko' : 'lo') : toLang;
    setFromLang(srcForPhrase);
    setToLang(dstForPhrase);
    setInputText(phrase);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    runTranslate(phrase, srcForPhrase, dstForPhrase);
  };

  const targetLangOptions = TRANSLATE_LANGS.filter((l) => l.code !== 'auto');

  return (
    <div className="h-full flex flex-col gap-2.5 overflow-hidden">
      {/* Top Language Selector Bar */}
      <div className="clay-cavity rounded-[20px] p-1.5 flex items-center gap-1.5 shrink-0">
        <div className="clay-tile flex-1 rounded-[14px] px-2.5 h-9 flex items-center min-w-0">
          <select
            aria-label="Source language"
            value={fromLang}
            onChange={(e) => setFromLang(e.target.value as TranslateLangCode)}
            className="w-full bg-transparent text-xs font-bold text-slate-800 focus:outline-none truncate cursor-pointer"
          >
            {TRANSLATE_LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.shortLabel}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleSwap}
          aria-label="Swap languages"
          className="clay-key-op w-9 h-9 rounded-[14px] flex items-center justify-center shrink-0"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
        </button>

        <div className="clay-tile flex-1 rounded-[14px] px-2.5 h-9 flex items-center min-w-0">
          <select
            aria-label="Target language"
            value={toLang}
            onChange={(e) => setToLang(e.target.value as LanguageCode)}
            className="w-full bg-transparent text-xs font-bold text-slate-800 focus:outline-none truncate cursor-pointer"
          >
            {targetLangOptions.map((l) => (
              <option key={l.code} value={l.code}>
                {l.shortLabel}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Input Box Cavity (clean full box, auto-translates as you type) */}
      <section className="flex-1 min-h-0 clay-cavity rounded-[22px] p-2.5 overflow-hidden">
        <div className="clay-tile h-full rounded-[16px] p-3.5 flex flex-col relative">
          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={copy.inputPlaceholder}
            maxLength={1000}
            className="w-full flex-1 bg-transparent resize-none text-[16px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none pr-6"
          />
          {inputText && (
            <button
              type="button"
              onClick={() => {
                setInputText('');
                setTranslatedText('');
                setPronunciation('');
                setErrorMsg('');
              }}
              aria-label="Clear text"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </section>

      {/* Output Box Cavity */}
      <section className="flex-[1.15] min-h-0 clay-cavity rounded-[22px] p-2.5 overflow-hidden">
        <div className="clay-row-active h-full rounded-[16px] p-3.5 flex flex-col justify-between overflow-hidden">
          {errorMsg ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-center px-2">
              <p className="text-xs font-medium text-rose-600 leading-relaxed">{errorMsg}</p>
              <button
                type="button"
                onClick={() => runTranslate(inputText, fromLang, toLang)}
                className="clay-tile px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{copy.retry}</span>
              </button>
            </div>
          ) : isLoading && !translatedText ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-[#5874F5]" />
              <span className="text-xs font-medium">{copy.translating}</span>
            </div>
          ) : translatedText ? (
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-0.5">
              <p className={`text-[18px] font-bold leading-relaxed text-slate-900 break-words whitespace-pre-wrap transition-opacity ${isLoading ? 'opacity-50' : 'opacity-100'}`}>
                {translatedText}
              </p>
              {pronunciation && (
                <p className="text-xs text-[#4E69D6] font-medium leading-relaxed">
                  {copy.pronunciationLabel}: {pronunciation}
                </p>
              )}
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              {copy.resultEmpty}
            </div>
          )}

          {translatedText && (
            <div className="flex items-center justify-between gap-1.5 pt-2 shrink-0 border-t border-slate-200/60 mt-1">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                {isLoading && <Loader2 className="w-3 h-3 animate-spin text-[#5874F5]" />}
                {isLoading ? copy.translating : ''}
              </span>

              <button
                type="button"
                onClick={handleCopy}
                className="clay-tile h-8 px-3 rounded-xl text-[11px] font-semibold text-slate-700 flex items-center gap-1"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-[#5874F5]" />
                )}
                <span>{copied ? copy.copied : copy.copy}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Quick Travel Phrases Strip (horizontal scroll, zero vertical scroll) */}
      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 shrink-0 h-8 no-scrollbar">
        <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap shrink-0 pl-1">
          {copy.quickTitle}
        </span>
        {phrases.map((phrase) => (
          <button
            key={phrase}
            type="button"
            onClick={() => handleQuickPhrase(phrase)}
            className="clay-tile px-2.5 py-1 rounded-xl text-[11px] font-semibold text-slate-700 whitespace-nowrap shrink-0 h-7 hover:text-[#4E69D6]"
          >
            {phrase}
          </button>
        ))}
      </div>
    </div>
  );
};

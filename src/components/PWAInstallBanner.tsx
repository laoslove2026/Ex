import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { LanguageCode } from '../types/currency';

interface PWAInstallBannerProps {
  language: LanguageCode;
  appName: string;
}

const INSTALL_COPY: Record<
  LanguageCode,
  {
    bannerText: string;
    addButton: string;
    alreadyAdded: string;
    guideTitle: string;
    iosStep1: string;
    iosStep2: string;
    androidStep1: string;
    androidStep2: string;
    close: string;
  }
> = {
  ko: {
    bannerText: '바탕화면에 앱 추가하고 바로 실행',
    addButton: '홈 화면 추가',
    alreadyAdded: '이미 추가함',
    guideTitle: '바탕화면에 추가하기',
    iosStep1: '하단(또는 상단) Safari 공유 버튼을 누르세요.',
    iosStep2: '메뉴에서 "홈 화면에 추가"를 선택하면 완료됩니다.',
    androidStep1: '브라우저 오른쪽 상단 메뉴(⋮)를 누르세요.',
    androidStep2: '"앱 설치" 또는 "홈 화면에 추가"를 선택하세요.',
    close: '닫기',
  },
  en: {
    bannerText: 'Add app to your home screen',
    addButton: 'Add App',
    alreadyAdded: 'Already added',
    guideTitle: 'Add to Home Screen',
    iosStep1: 'Tap the Share button in Safari toolbar.',
    iosStep2: 'Scroll down and tap "Add to Home Screen".',
    androidStep1: 'Tap the browser menu (⋮) in the top right.',
    androidStep2: 'Tap "Install app" or "Add to Home screen".',
    close: 'Close',
  },
  lo: {
    bannerText: 'ເພີ່ມແອັບໃສ່ໜ້າຈໍຫຼັກເພື່ອໃຊ້ງານໄວ',
    addButton: 'ເພີ່ມໜ້າຈໍຫຼັກ',
    alreadyAdded: 'ເພີ່ມແລ້ວ',
    guideTitle: 'ເພີ່ມໃສ່ໜ້າຈໍຫຼັກ',
    iosStep1: 'ກົດປຸ່ມ Share ໃນ Safari.',
    iosStep2: 'ເລືອກ "Add to Home Screen".',
    androidStep1: 'ກົດເມນູ (⋮) ມຸມຂວາເທິງຂອງບຣາວເຊີ.',
    androidStep2: 'ເລືອກ "Install app" ຫຼື "Add to Home screen".',
    close: 'ປິດ',
  },
  zh: {
    bannerText: '添加到手机桌面，随时一键打开',
    addButton: '添加到桌面',
    alreadyAdded: '已添加',
    guideTitle: '添加到手机桌面',
    iosStep1: '点击 Safari 工具栏中的“分享”按钮。',
    iosStep2: '向下滑动并点击“添加到主屏幕”。',
    androidStep1: '点击浏览器右上角菜单 (⋮)。',
    androidStep2: '选择“安装应用”或“添加到主屏幕”。',
    close: '关闭',
  },
  ja: {
    bannerText: 'ホーム画面に追加してアプリのように使う',
    addButton: 'ホームに追加',
    alreadyAdded: '追加済み',
    guideTitle: 'ホーム画面に追加',
    iosStep1: 'Safari の共有ボタンをタップします。',
    iosStep2: '「ホーム画面に追加」を選択してください。',
    androidStep1: 'ブラウザ右上のメニュー (⋮) をタップします。',
    androidStep2: '「アプリをインストール」または「ホーム画面に追加」を選択。',
    close: '閉じる',
  },
  vi: {
    bannerText: 'Thêm vào màn hình chính để mở nhanh',
    addButton: 'Thêm ứng dụng',
    alreadyAdded: 'Đã thêm',
    guideTitle: 'Thêm vào màn hình chính',
    iosStep1: 'Nhấn nút Chia sẻ trên thanh công cụ Safari.',
    iosStep2: 'Chọn "Thêm vào MH chính".',
    androidStep1: 'Nhấn menu trình duyệt (⋮) ở góc trên.',
    androidStep2: 'Chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".',
    close: 'Đóng',
  },
  th: {
    bannerText: 'เพิ่มแอปลงหน้าจอหลักเพื่อเปิดใช้ง่าย',
    addButton: 'เพิ่มลงหน้าจอ',
    alreadyAdded: 'เพิ่มแล้ว',
    guideTitle: 'เพิ่มลงหน้าจอหลัก',
    iosStep1: 'แตะปุ่มแชร์ในแถบเครื่องมือ Safari',
    iosStep2: 'เลือก "เพิ่มไปยังหน้าจอโฮม"',
    androidStep1: 'แตะเมนูเบราว์เซอร์ (⋮) ที่มุมขวาบน',
    androidStep2: 'เลือก "ติดตั้งแอป" หรือ "เพิ่มลงในหน้าจอหลัก"',
    close: 'ปิด',
  },
};

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ language, appName }) => {
  const { isInstallable, isInstalled, isIOS, isMobile, install, markInstalled } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [dismissedSession, setDismissedSession] = useState(false);

  // Never show anything if already installed / running in standalone mode
  if (isInstalled || dismissedSession) {
    return null;
  }

  // Only show on mobile devices or when native install prompt is available
  if (!isMobile && !isInstallable && !isIOS) {
    return null;
  }

  const copy = INSTALL_COPY[language] ?? INSTALL_COPY.ko;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const outcome = await install();
      if (outcome === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <div className="clay-cavity rounded-[14px] px-2.5 py-1 flex items-center justify-between gap-2 shrink-0 h-8">
        <div className="flex items-center gap-1.5 min-w-0">
          <img
            src="/logo.png"
            alt={appName}
            className="w-4 h-4 rounded-md object-cover shrink-0"
          />
          <span className="text-[11px] font-medium text-slate-700 truncate">
            {copy.bannerText}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="clay-gradient-blue text-white px-2.5 py-0.5 rounded-lg text-[10px] font-bold flex items-center gap-1 whitespace-nowrap h-6"
          >
            <Download className="w-3 h-3" />
            <span>{copy.addButton}</span>
          </button>

          <button
            type="button"
            onClick={markInstalled}
            title={copy.alreadyAdded}
            aria-label={copy.alreadyAdded}
            className="text-[10px] font-medium text-slate-500 hover:text-slate-800 px-1.5 py-0.5 whitespace-nowrap"
          >
            {copy.alreadyAdded}
          </button>

          <button
            type="button"
            onClick={() => setDismissedSession(true)}
            aria-label={copy.close}
            className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-700"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/30 backdrop-blur-sm p-3"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="clay-tray w-full max-w-[380px] rounded-[28px] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt={appName}
                  className="w-10 h-10 rounded-xl shadow-sm object-cover"
                />
                <div>
                  <h3 className="text-sm font-bold text-slate-800">{copy.guideTitle}</h3>
                  <p className="text-xs text-slate-500">{appName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={copy.close}
                className="clay-tile w-9 h-9 rounded-full flex items-center justify-center text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="clay-cavity rounded-2xl p-3.5 space-y-2.5 text-xs text-slate-700">
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full clay-gradient-blue text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  1
                </span>
                <p className="leading-relaxed flex items-center gap-1 flex-wrap">
                  {isIOS ? (
                    <>
                      <Share className="w-3.5 h-3.5 text-[#5874F5] inline shrink-0" />
                      <span>{copy.iosStep1}</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-[#5874F5] inline shrink-0" />
                      <span>{copy.androidStep1}</span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full clay-gradient-warm text-white flex items-center justify-center text-[11px] font-bold shrink-0">
                  2
                </span>
                <p className="leading-relaxed">{isIOS ? copy.iosStep2 : copy.androidStep2}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  markInstalled();
                  setShowGuide(false);
                }}
                className="clay-tile py-2.5 rounded-xl text-xs font-semibold text-slate-600"
              >
                {copy.alreadyAdded}
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="clay-gradient-blue text-white py-2.5 rounded-xl text-xs font-bold"
              >
                {copy.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

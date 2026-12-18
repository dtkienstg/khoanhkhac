import React, { useEffect, useState } from "react";
import { Download, Share, Smartphone, X, MoreVertical } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowGuide(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGuide]);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Cài ứng dụng Lumina lên điện thoại"
        className="min-h-[40px] md:min-h-[44px] px-2.5 sm:px-3.5 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] text-[#1C1B19] text-[10px] sm:text-[11px] font-medium tracking-[0.1em] sm:tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
      >
        {isInstallable ? (
          <Download className="w-3.5 h-3.5 text-[#8A6B49]" />
        ) : (
          <Smartphone className="w-3.5 h-3.5 text-[#8A6B49]" />
        )}
        <span className="hidden min-[360px]:inline">Cài App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1B19]/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowGuide(false);
          }}
        >
          <div className="lumina-modal-panel w-full max-w-md bg-white border border-[#E2DDD5] rounded-t-2xl sm:rounded-none overflow-hidden pb-safe">
            <div className="sm:hidden w-10 h-1 bg-[#E2DDD5] rounded-full mx-auto mt-2.5" />
            <div className="px-6 py-4 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275] mb-1">
                  Ứng dụng di động · PWA
                </p>
                <h2
                  id="pwa-guide-title"
                  className="font-serif text-[26px] text-[#1C1B19] leading-tight font-normal"
                >
                  Cài Lumina lên màn hình chính
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Đóng hướng dẫn cài ứng dụng"
                className="min-h-[44px] min-w-[44px] -mt-1 -mr-2 flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-[13px] text-[#1C1B19] leading-relaxed">
              <p className="text-[#8C8275]">
                Sau khi cài, Lumina sẽ có biểu tượng riêng ngoài màn hình điện
                thoại, mở toàn màn hình không thanh địa chỉ và xem được dữ liệu
                ngoại tuyến.
              </p>

              {isIOS ? (
                <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A6B49]">
                    Trên iPhone / iPad (Safari)
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-medium tabular-nums">1.</span>
                    <span>
                      Bấm vào biểu tượng{" "}
                      <strong className="inline-flex items-center gap-1 text-[#1C1B19]">
                        <Share className="w-3.5 h-3.5 text-[#8A6B49]" /> Chia sẻ
                      </strong>{" "}
                      ở thanh dưới của Safari.
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-medium tabular-nums">2.</span>
                    <span>
                      Cuộn xuống chọn{" "}
                      <strong>Thêm vào MH chính (Add to Home Screen)</strong> rồi
                      bấm <strong>Thêm</strong>.
                    </span>
                  </p>
                </div>
              ) : (
                <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#8A6B49]">
                    Trên Android / Trình duyệt di động
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-medium tabular-nums">1.</span>
                    <span>
                      Bấm nút menu{" "}
                      <strong className="inline-flex items-center gap-0.5 text-[#1C1B19]">
                        <MoreVertical className="w-3.5 h-3.5 text-[#8A6B49]" />
                      </strong>{" "}
                      góc trên phải Chrome (hoặc mở trang trực tiếp bằng trình duyệt
                      ngoài khung xem trước).
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-medium tabular-nums">2.</span>
                    <span>
                      Chọn{" "}
                      <strong>
                        Cài đặt ứng dụng / Thêm vào màn hình chính
                      </strong>{" "}
                      để cài đặt.
                    </span>
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

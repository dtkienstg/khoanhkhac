import React, { useEffect, useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
} from "lucide-react";
import { MomentPost } from "../types";
import { formatVietnameseDate } from "../utils/storage";

interface LightboxModalProps {
  post: MomentPost | null;
  currentIndex: number;
  totalCount: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  post,
  currentIndex,
  totalCount,
  onPrev,
  onNext,
  onClose,
}) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });

  useEffect(() => {
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
  }, [post?.id]);

  useEffect(() => {
    if (!post) {
      setIsSlideshow(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && totalCount > 1) onPrev();
      if (e.key === "ArrowRight" && totalCount > 1) onNext();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [post, totalCount, onPrev, onNext, onClose]);

  useEffect(() => {
    if (!post || !isSlideshow || totalCount <= 1) return;
    const timer = window.setInterval(() => {
      onNext();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [post, isSlideshow, totalCount, onNext]);

  if (!post) return null;

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    setIsSlideshow(false);
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(
      0,
      Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
    );
    const yPct = Math.max(
      0,
      Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)
    );

    if (!isZoomed) {
      setZoomOrigin({ x: xPct, y: yPct });
      setIsZoomed(true);
    } else {
      setIsZoomed(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141311]/95 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-8 pt-safe pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label="Trình xem ảnh phóng lớn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-[#F5F3EF]">
        <div className="flex items-center gap-3 text-[11px] tracking-[0.16em] uppercase text-[#C9C2B8]">
          {totalCount > 1 && (
            <>
              <span className="tabular-nums text-white font-medium">
                {currentIndex + 1} / {totalCount}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{post.context}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {formatVietnameseDate(post.createdAt)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {totalCount > 1 && (
            <button
              type="button"
              onClick={() => {
                setIsZoomed(false);
                setIsSlideshow((s) => !s);
              }}
              className={`min-h-[44px] px-3.5 border text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isSlideshow
                  ? "border-[#8A6B49] bg-[#8A6B49] text-white"
                  : "border-white/25 hover:border-white text-white"
              }`}
            >
              {isSlideshow ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Trình chiếu</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              setIsZoomed((z) => !z);
            }}
            className="min-h-[44px] px-3.5 border border-white/25 hover:border-white text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="w-4 h-4" />
                <span className="hidden sm:inline">Thu nhỏ</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4" />
                <span className="hidden sm:inline">Phóng to</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="min-h-[44px] min-w-[44px] border border-white/25 hover:border-white text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Image Viewport with Prev/Next & click-position zoom */}
      <div className="flex-1 flex items-center justify-center gap-2 sm:gap-5 my-4 overflow-hidden relative">
        {totalCount > 1 && (
          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              onPrev();
            }}
            aria-label="Ảnh trước"
            className="min-h-[48px] min-w-[44px] sm:min-w-[48px] border border-white/20 hover:border-white bg-black/35 text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div
          key={post.id}
          onClick={handleImageClick}
          className={`lumina-lightbox-enter relative max-w-5xl max-h-[70vh] overflow-hidden border border-white/15 bg-black/40 select-none ${
            isZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
          }`}
          title="Bấm trực tiếp vào ảnh để phóng to hoặc thu nhỏ tại điểm chạm"
        >
          <img
            src={post.imageUrl}
            alt={post.caption}
            referrerPolicy="no-referrer"
            className="max-h-[70vh] w-auto object-contain transition-transform duration-300 ease-out"
            style={{
              transform: isZoomed ? "scale(2.15)" : "scale(1)",
              transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
            }}
          />
        </div>

        {totalCount > 1 && (
          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              onNext();
            }}
            aria-label="Ảnh tiếp theo"
            className="min-h-[48px] min-w-[44px] sm:min-w-[48px] border border-white/20 hover:border-white bg-black/35 text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Caption & Swatches */}
      <div className="max-w-4xl mx-auto w-full text-center space-y-3">
        <p className="font-serif italic text-[20px] sm:text-[24px] text-white/95 leading-snug">
          “{post.caption}”
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#C9C2B8]">
          <span>
            Chạm trực tiếp vào ảnh để phóng to tại vị trí chạm · Dùng phím ← → để chuyển ảnh
          </span>
          <span aria-hidden="true">·</span>
          <div className="inline-flex items-center gap-2">
            {post.visualAnalysis.dominantColors.map((hex, i) => (
              <span
                key={`${hex}-${i}`}
                className="w-3.5 h-3.5 border border-white/30 inline-block"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

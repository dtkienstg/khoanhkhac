import React, { useEffect, useState } from "react";
import { X, ZoomIn, ZoomOut } from "lucide-react";
import { MomentPost } from "../types";
import { formatVietnameseDate } from "../utils/storage";

interface LightboxModalProps {
  post: MomentPost | null;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({ post, onClose }) => {
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });

  useEffect(() => {
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
  }, [post?.id]);

  useEffect(() => {
    if (!post) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [post, onClose]);

  if (!post) return null;

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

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
      <div className="flex items-center justify-between gap-4 text-[#F5F3EF]">
        <div className="flex items-center gap-3 text-[11px] tracking-[0.16em] uppercase text-[#C9C2B8]">
          <span>{post.context}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{formatVietnameseDate(post.createdAt)}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsZoomed((z) => !z)}
            className="min-h-[44px] px-3.5 border border-white/25 hover:border-white text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="w-4 h-4" />
                <span>Thu nhỏ</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4" />
                <span>Phóng to</span>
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

      {/* Image Viewport with click-position zoom */}
      <div className="flex-1 flex items-center justify-center my-4 overflow-hidden">
        <div
          onClick={handleImageClick}
          className={`relative max-w-5xl max-h-[70vh] overflow-hidden border border-white/15 bg-black/40 select-none ${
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
      </div>

      {/* Bottom Caption & Swatches */}
      <div className="max-w-4xl mx-auto w-full text-center space-y-3">
        <p className="font-serif italic text-[20px] sm:text-[24px] text-white/95 leading-snug">
          “{post.caption}”
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] text-[#C9C2B8]">
          <span>Chạm trực tiếp vào ảnh để phóng to / thu nhỏ tại vị trí chạm</span>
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

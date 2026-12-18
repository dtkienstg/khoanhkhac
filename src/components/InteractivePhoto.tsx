import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Maximize2,
  RotateCw,
} from "lucide-react";
import { normalizeAssetUrl } from "../data/samplePosts";

interface RippleItem {
  id: number;
  x: number;
  y: number;
}

interface InteractivePhotoProps {
  src: string;
  images?: string[];
  alt: string;
  onOpenLightbox: (imageIndex?: number) => void;
  aspectClass?: string;
  enableTilt?: boolean;
}

export const InteractivePhoto: React.FC<InteractivePhotoProps> = ({
  src,
  images,
  alt,
  onOpenLightbox,
  aspectClass = "aspect-[4/3]",
  enableTilt = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);

  const photoList = React.useMemo(() => {
    const raw =
      images && images.length > 0 ? images : src ? [src] : [];
    const normalized = raw.map((u) => normalizeAssetUrl(u)).filter(Boolean);
    return normalized.length > 0 ? normalized : [];
  }, [src, images]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [retrySeed, setRetrySeed] = useState(0);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  // Reset active index and error map cleanly whenever the image list changes
  useEffect(() => {
    setActiveIndex(0);
    setFailedUrls({});
  }, [src, images]);

  const safeIndex = Math.min(activeIndex, Math.max(0, photoList.length - 1));
  const currentUrl = photoList[safeIndex] ?? "";
  const isCurrentFailed = !currentUrl || Boolean(failedUrls[currentUrl]);
  const hasMultiple = photoList.length > 1;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!enableTilt) return;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const finePointer = window.matchMedia(
      "(hover: hover) and (pointer: fine)"
    ).matches;
    if (prefersReduced || !finePointer || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = (px - 0.5) * 4.5;
    const rotateX = (0.5 - py) * 4.5;

    setTiltStyle({
      transform: `perspective(1100px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`,
      ["--mx" as string]: `${(px * 100).toFixed(1)}%`,
      ["--my" as string]: `${(py * 100).toFixed(1)}%`,
    });
  };

  const handleMouseLeave = () => {
    setTiltStyle({});
  };

  const goPrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev - 1 + photoList.length) % photoList.length);
  };

  const goNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!hasMultiple) return;
    setActiveIndex((prev) => (prev + 1) % photoList.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    suppressClickRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || !touchStartRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 12) {
      suppressClickRef.current = true;
      setDragOffsetPx(Math.max(-90, Math.min(90, dx * 0.45)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!hasMultiple || !touchStartRef.current) {
      setDragOffsetPx(0);
      return;
    }
    const endTouch = e.changedTouches[0];
    const dx = endTouch ? endTouch.clientX - touchStartRef.current.x : 0;
    const dy = endTouch ? endTouch.clientY - touchStartRef.current.y : 0;
    touchStartRef.current = null;
    setDragOffsetPx(0);

    if (Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy)) {
      suppressClickRef.current = true;
      if (dx < 0) {
        setActiveIndex((prev) => (prev + 1) % photoList.length);
      } else {
        setActiveIndex((prev) => (prev - 1 + photoList.length) % photoList.length);
      }
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 260);
    }
  };

  const handleActivate = (clientX?: number, clientY?: number) => {
    if (suppressClickRef.current) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (
      !prefersReducedMotion &&
      containerRef.current &&
      clientX !== undefined &&
      clientY !== undefined
    ) {
      const rect = containerRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const id = Date.now();
      setRipples((prev) => [...prev, { id, x, y }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, 520);
      window.setTimeout(() => {
        onOpenLightbox(safeIndex);
      }, 150);
    } else {
      onOpenLightbox(safeIndex);
    }
  };

  const handleRetryImage = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentUrl) return;
    setFailedUrls((prev) => {
      const next = { ...prev };
      delete next[currentUrl];
      return next;
    });
    setRetrySeed((s) => s + 1);
  };

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-label={`Xem ảnh lớn: ${alt}`}
      style={tiltStyle}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => handleActivate(e.clientX, e.clientY)}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" && hasMultiple) {
          e.preventDefault();
          goPrev();
        } else if (e.key === "ArrowRight" && hasMultiple) {
          e.preventDefault();
          goNext();
        } else if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleActivate();
        }
      }}
      className={`lumina-photo-frame w-full ${aspectClass} bg-[var(--lumina-surface-muted)] select-none focus-visible:outline-2 focus-visible:outline-[var(--lumina-accent)] touch-pan-y`}
    >
      {isCurrentFailed ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 text-[var(--lumina-muted)] p-6 text-center">
          <ImageOff className="w-7 h-7 stroke-[1.5]" />
          <span className="text-[11px] tracking-[0.14em] uppercase">
            Không tải được khung hình
          </span>
          <span className="font-serif text-[17px] text-[var(--lumina-ink)] line-clamp-2 max-w-xs">
            {alt}
          </span>
          {currentUrl && (
            <button
              type="button"
              onClick={handleRetryImage}
              className="mt-1 min-h-[44px] px-4 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[var(--lumina-ink)] text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>Thử tải lại</span>
            </button>
          )}
        </div>
      ) : (
        <div
          key={retrySeed}
          className="w-full h-full flex transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
          style={{
            transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
          }}
        >
          {photoList.map((imgUrl, idx) => (
            <div
              key={`${idx}-${imgUrl.slice(0, 40)}`}
              className="w-full h-full shrink-0 overflow-hidden"
            >
              <img
                src={imgUrl}
                alt={
                  hasMultiple
                    ? `${alt} (khung ${idx + 1}/${photoList.length})`
                    : alt
                }
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() =>
                  setFailedUrls((prev) => ({ ...prev, [imgUrl]: true }))
                }
                className="lumina-photo-img lumina-curtain-img w-full h-full object-cover"
              />
            </div>
          ))}
        </div>
      )}

      {/* Multi-photo top counter & navigation controls */}
      {hasMultiple && !isCurrentFailed && (
        <>
          <div
            className="absolute top-3 left-3 z-[4] bg-[#1C1B19]/75 backdrop-blur-xs text-white px-2.5 py-1 text-[10px] font-medium tracking-[0.16em] uppercase tabular-nums pointer-events-none"
            aria-hidden="true"
          >
            {safeIndex + 1} / {photoList.length}
          </div>

          <button
            type="button"
            onClick={goPrev}
            aria-label="Ảnh trước"
            className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 z-[5] min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#1C1B19]/45 hover:bg-[#1C1B19]/80 text-white backdrop-blur-xs transition-all sm:opacity-0 sm:group-hover:opacity-100 md:opacity-85 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={goNext}
            aria-label="Ảnh tiếp theo"
            className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 z-[5] min-h-[44px] min-w-[44px] flex items-center justify-center bg-[#1C1B19]/45 hover:bg-[#1C1B19]/80 text-white backdrop-blur-xs transition-all sm:opacity-0 sm:group-hover:opacity-100 md:opacity-85 cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          {/* Architectural segmented frame bars */}
          <div
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-[5] flex items-center gap-1.5 bg-[#1C1B19]/55 backdrop-blur-xs px-2.5 py-2"
            onClick={(e) => e.stopPropagation()}
          >
            {photoList.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
                aria-label={`Chuyển đến ảnh ${idx + 1}`}
                className="py-1.5 px-0.5 cursor-pointer flex items-center"
              >
                <span
                  className={`block h-[3px] transition-all ${
                    idx === safeIndex
                      ? "w-6 bg-[#C89B6E]"
                      : "w-3 bg-white/45 hover:bg-white/80"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}

      {/* Pointer-following soft spotlight glow */}
      <div className="lumina-pointer-glow" aria-hidden="true" />

      {/* Diagonal light sheen (desktop hover only) */}
      <div className="lumina-sheen" aria-hidden="true" />

      {/* 4 Architectural Corner Brackets (desktop hover only) */}
      <span className="lumina-corner lumina-corner-tl" aria-hidden="true" />
      <span className="lumina-corner lumina-corner-tr" aria-hidden="true" />
      <span className="lumina-corner lumina-corner-bl" aria-hidden="true" />
      <span className="lumina-corner lumina-corner-br" aria-hidden="true" />

      {/* Desktop hover label */}
      <div
        className={`lumina-hover-badge bg-[#1C1B19]/85 backdrop-blur-sm text-white px-3.5 py-1.5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.18em] uppercase whitespace-nowrap ${
          hasMultiple ? "bottom-11" : "bottom-4"
        }`}
        aria-hidden="true"
      >
        <Maximize2 className="w-3 h-3" />
        <span>Xem ảnh lớn</span>
      </div>

      {/* Tap / Click Ripple Waves */}
      {ripples.map((r) => (
        <span
          key={r.id}
          className="lumina-ripple-circle"
          style={{ left: r.x, top: r.y }}
          aria-hidden="true"
        />
      ))}
    </div>
  );
};

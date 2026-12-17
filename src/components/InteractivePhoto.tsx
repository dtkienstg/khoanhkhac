import React, { useRef, useState } from "react";
import { ImageOff, Maximize2 } from "lucide-react";

interface RippleItem {
  id: number;
  x: number;
  y: number;
}

interface InteractivePhotoProps {
  src: string;
  alt: string;
  onOpenLightbox: () => void;
  aspectClass?: string;
}

export const InteractivePhoto: React.FC<InteractivePhotoProps> = ({
  src,
  alt,
  onOpenLightbox,
  aspectClass = "aspect-[4/3]",
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ripples, setRipples] = useState<RippleItem[]>([]);
  const [hasError, setHasError] = useState(false);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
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

  const handleActivate = (clientX?: number, clientY?: number) => {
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
        onOpenLightbox();
      }, 170);
    } else {
      onOpenLightbox();
    }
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
      onClick={(e) => handleActivate(e.clientX, e.clientY)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleActivate();
        }
      }}
      className={`lumina-photo-frame w-full ${aspectClass} bg-[#ECE8E0] select-none focus-visible:outline-2 focus-visible:outline-[#8A6B49]`}
    >
      {hasError ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#8C8275] p-6 text-center">
          <ImageOff className="w-7 h-7 stroke-[1.5]" />
          <span className="text-[12px] tracking-[0.12em] uppercase">
            Không tải được khung hình
          </span>
          <span className="font-serif text-[17px] text-[#1C1B19] line-clamp-2 max-w-xs">
            {alt}
          </span>
        </div>
      ) : (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setHasError(true)}
          className="lumina-photo-img lumina-curtain-img w-full h-full object-cover"
        />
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
        className="lumina-hover-badge bg-[#1C1B19]/85 backdrop-blur-sm text-white px-3.5 py-1.5 inline-flex items-center gap-2 text-[10px] font-medium tracking-[0.18em] uppercase whitespace-nowrap"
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

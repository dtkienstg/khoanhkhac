import React, { useEffect, useState } from "react";
import { ArrowDownRight, Lock, Pencil, Plus } from "lucide-react";
import { SiteContent, SiteEditorTab } from "../types";

interface HeroBannerProps {
  siteContent: SiteContent;
  isAdmin: boolean;
  isEditMode: boolean;
  onOpenUpload: () => void;
  onOpenAuth: () => void;
  onOpenSiteEditor: (tab: SiteEditorTab) => void;
  onScrollToFeed: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  siteContent,
  isAdmin,
  isEditMode,
  onOpenUpload,
  onOpenAuth,
  onOpenSiteEditor,
  onScrollToFeed,
}) => {
  const [scrollState, setScrollState] = useState({ y: 0, ratio: 0 });

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let rafId = 0;

    const handleScroll = () => {
      if (motionQuery.matches) {
        setScrollState({ y: 0, ratio: 0 });
        return;
      }
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const clamped = Math.min(window.scrollY, 620);
        const ratio = clamped / 620;
        const parallaxFactor = window.innerWidth >= 768 ? 0.34 : 0.14;
        setScrollState({
          y: clamped * parallaxFactor,
          ratio,
        });
      });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const heroScale = 1.07 - scrollState.ratio * 0.07;
  const textShiftY = -scrollState.ratio * 34;
  const textOpacity = Math.max(0.25, 1 - scrollState.ratio * 0.85);

  return (
    <section className="w-full border-b border-[#E2DDD5]">
      <div
        className={`relative h-[460px] sm:h-[540px] lg:h-[600px] w-full overflow-hidden bg-[#1C1B19] ${
          isAdmin && isEditMode ? "ring-2 ring-inset ring-[#8A6B49]" : ""
        }`}
      >
        <img
          src={siteContent.heroImageUrl}
          alt={siteContent.heroTitle}
          referrerPolicy="no-referrer"
          className="w-full h-[124%] object-cover object-center will-change-transform"
          style={{
            transform: `translate3d(0, ${scrollState.y - 38}px, 0) scale(${heroScale})`,
          }}
        />

        {/* Measured architectural gradient scrim for WCAG AA legibility */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1C1B19]/88 via-[#1C1B19]/42 to-[#1C1B19]/20"
          aria-hidden="true"
        />

        {isAdmin && isEditMode && (
          <button
            type="button"
            onClick={() => onOpenSiteEditor("hero")}
            className="absolute top-4 right-4 sm:top-6 sm:right-8 z-20 min-h-[44px] px-4 bg-white/95 hover:bg-[#8A6B49] text-[#1C1B19] hover:text-white border border-[#8A6B49] text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Sửa ảnh bìa &amp; nội dung Hero</span>
          </button>
        )}

        <div className="absolute inset-0 flex items-end">
          <div
            className="max-w-7xl mx-auto w-full px-4 sm:px-8 pb-10 sm:pb-14 lg:pb-16 will-change-transform"
            style={{
              transform: `translate3d(0, ${textShiftY}px, 0)`,
              opacity: textOpacity,
            }}
          >
            <div className="max-w-2xl">
              <p className="text-[11px] font-medium tracking-[0.22em] uppercase text-[#E2DDD5] mb-3">
                {siteContent.heroKicker}
              </p>
              <h1 className="font-serif text-[36px] sm:text-[52px] lg:text-[60px] font-normal leading-[1.06] text-white tracking-tight mb-4">
                {siteContent.heroTitle}
              </h1>
              <p className="text-[15px] sm:text-[16px] leading-[1.65] text-[#F5F3EF]/90 max-w-xl mb-7">
                {siteContent.heroDescription}
              </p>

              <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={onOpenUpload}
                    className="min-h-[48px] px-7 bg-[#8A6B49] hover:bg-[#73583B] text-white text-[11px] font-medium tracking-[0.18em] uppercase inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ghi lại khoảnh khắc</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="min-h-[48px] px-7 bg-[#8A6B49] hover:bg-[#73583B] text-white text-[11px] font-medium tracking-[0.18em] uppercase inline-flex items-center gap-2.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Đăng nhập Admin</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onScrollToFeed}
                  className="min-h-[48px] px-6 border border-white/55 hover:border-white bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-[11px] font-medium tracking-[0.18em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>{siteContent.heroSecondaryCta}</span>
                  <ArrowDownRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Architectural Editorial Marquee Divider */}
      <div className="relative lumina-marquee-wrap bg-white border-t border-[#E2DDD5] py-3 overflow-hidden select-none">
        <div className="lumina-marquee-track text-[11px] tracking-[0.22em] uppercase text-[#8C8275]">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-8 pr-8 shrink-0">
              {siteContent.marqueeItems.map((phrase, pIdx) => (
                <React.Fragment key={`${idx}-${pIdx}`}>
                  <span>{phrase}</span>
                  <span className="text-[#8A6B49]" aria-hidden="true">
                    ◆
                  </span>
                </React.Fragment>
              ))}
            </div>
          ))}
        </div>

        {isAdmin && isEditMode && (
          <button
            type="button"
            onClick={() => onOpenSiteEditor("sections")}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-10 min-h-[34px] px-3 bg-white border border-[#8A6B49] text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>Sửa dải chữ</span>
          </button>
        )}
      </div>
    </section>
  );
};

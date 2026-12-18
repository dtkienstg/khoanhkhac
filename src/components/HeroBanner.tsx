import React, { useEffect, useState } from "react";
import { ArrowDownRight, Lock, Pencil, Plus } from "lucide-react";
import { HERO_IMAGE_URL, normalizeAssetUrl } from "../data/samplePosts";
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
  const [heroSrcFailed, setHeroSrcFailed] = useState(false);

  const normalizedHeroSrc =
    normalizeAssetUrl(siteContent.heroImageUrl) || HERO_IMAGE_URL;

  useEffect(() => {
    setHeroSrcFailed(false);
  }, [normalizedHeroSrc]);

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
    <section className="w-full border-b border-[var(--lumina-border)]">
      <div
        className={`relative min-h-[340px] h-[44svh] max-h-[420px] sm:h-[520px] sm:max-h-none lg:h-[600px] w-full overflow-hidden bg-[#1C1B19] ${
          isAdmin && isEditMode ? "ring-2 ring-inset ring-[var(--lumina-accent)]" : ""
        }`}
      >
        <div
          className="w-full h-[126%] will-change-transform"
          style={{
            transform: `translate3d(0, ${scrollState.y - 42}px, 0) scale(${heroScale})`,
          }}
        >
          <img
            src={heroSrcFailed ? HERO_IMAGE_URL : normalizedHeroSrc}
            alt={siteContent.heroTitle}
            referrerPolicy="no-referrer"
            onError={() => setHeroSrcFailed(true)}
            className="lumina-hero-ambient w-full h-full object-cover object-center"
          />
        </div>

        {/* Measured architectural gradient scrim for WCAG AA legibility */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#1C1B19]/92 via-[#1C1B19]/45 to-[#1C1B19]/20"
          aria-hidden="true"
        />

        {isAdmin && isEditMode && (
          <button
            type="button"
            onClick={() => onOpenSiteEditor("hero")}
            className="absolute top-3 right-3 sm:top-6 sm:right-8 z-20 min-h-[40px] sm:min-h-[44px] px-3 sm:px-4 bg-white/95 hover:bg-[#8A6B49] text-[#1C1B19] hover:text-white border border-[#8A6B49] text-[10px] sm:text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sửa ảnh bìa &amp; nội dung Hero</span>
            <span className="sm:hidden">Sửa Hero</span>
          </button>
        )}

        <div className="absolute inset-0 flex items-end">
          <div
            className="max-w-7xl mx-auto w-full px-4 sm:px-8 pb-6 sm:pb-14 lg:pb-16 flex items-end justify-between gap-8 will-change-transform"
            style={{
              transform: `translate3d(0, ${textShiftY}px, 0)`,
              opacity: textOpacity,
            }}
          >
            <div className="max-w-2xl w-full">
              <p
                style={{ ["--hero-delay" as string]: "60ms" }}
                className="lumina-hero-stagger text-[10px] sm:text-[11px] font-medium tracking-[0.2em] sm:tracking-[0.22em] uppercase text-[#E2DDD5] mb-2 sm:mb-3"
              >
                {siteContent.heroKicker}
              </p>
              <h1
                style={{ ["--hero-delay" as string]: "160ms" }}
                className="lumina-hero-stagger font-serif text-[30px] sm:text-[52px] lg:text-[62px] font-normal leading-[1.08] text-white tracking-tight mb-2.5 sm:mb-4"
              >
                {siteContent.heroTitle}
              </h1>
              <p
                style={{ ["--hero-delay" as string]: "260ms" }}
                className="lumina-hero-stagger text-[13px] sm:text-[16px] leading-[1.55] sm:leading-[1.65] text-[#F5F3EF]/90 max-w-xl mb-5 sm:mb-7 line-clamp-3 sm:line-clamp-none"
              >
                {siteContent.heroDescription}
              </p>

              <div
                style={{ ["--hero-delay" as string]: "360ms" }}
                className="lumina-hero-stagger flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-4"
              >
                {isAdmin ? (
                  <button
                    type="button"
                    onClick={onOpenUpload}
                    className="min-h-[44px] sm:min-h-[48px] px-4 sm:px-7 bg-[var(--lumina-accent)] hover:bg-[var(--lumina-accent-hover)] text-[var(--lumina-accent-fg)] text-[10px] sm:text-[11px] font-medium tracking-[0.14em] sm:tracking-[0.18em] uppercase inline-flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ghi lại khoảnh khắc</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="min-h-[44px] sm:min-h-[48px] px-4 sm:px-7 bg-[var(--lumina-accent)] hover:bg-[var(--lumina-accent-hover)] text-[var(--lumina-accent-fg)] text-[10px] sm:text-[11px] font-medium tracking-[0.14em] sm:tracking-[0.18em] uppercase inline-flex items-center gap-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Đăng nhập Admin</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onScrollToFeed}
                  className="min-h-[44px] sm:min-h-[48px] px-4 sm:px-6 border border-white/55 hover:border-white bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-[10px] sm:text-[11px] font-medium tracking-[0.14em] sm:tracking-[0.18em] uppercase inline-flex items-center gap-1.5 sm:gap-2 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer whitespace-nowrap"
                >
                  <span>{siteContent.heroSecondaryCta}</span>
                  <ArrowDownRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Animated Architectural Scroll Cue (Desktop) */}
            <button
              type="button"
              onClick={onScrollToFeed}
              aria-label="Cuộn xuống xem nhật ký"
              className="hidden md:flex flex-col items-center gap-3 text-white/80 hover:text-white transition-colors cursor-pointer shrink-0 pb-1"
            >
              <span className="text-[10px] tracking-[0.22em] uppercase [writing-mode:vertical-rl]">
                Khám phá
              </span>
              <span className="w-[1px] h-14 bg-white/25 overflow-hidden relative block">
                <span className="lumina-scroll-cue-bar absolute inset-x-0 top-0 h-7 bg-[#C89B6E] block" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Architectural Editorial Marquee Divider */}
      <div className="relative lumina-marquee-wrap bg-[var(--lumina-surface)] border-t border-[var(--lumina-border)] py-3 overflow-hidden select-none">
        <div className="lumina-marquee-track text-[11px] tracking-[0.22em] uppercase text-[var(--lumina-muted)]">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex items-center gap-8 pr-8 shrink-0">
              {siteContent.marqueeItems.map((phrase, pIdx) => (
                <React.Fragment key={`${idx}-${pIdx}`}>
                  <span className="hover:text-[var(--lumina-ink)] transition-colors">
                    {phrase}
                  </span>
                  <span
                    className="text-[var(--lumina-accent)] inline-block transition-transform duration-500"
                    style={{
                      transform: `rotate(${Math.round(scrollState.ratio * 180)}deg)`,
                    }}
                    aria-hidden="true"
                  >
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
            className="absolute right-4 top-1/2 -translate-y-1/2 z-10 min-h-[34px] px-3 bg-[var(--lumina-surface)] border border-[var(--lumina-accent)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>Sửa dải chữ</span>
          </button>
        )}
      </div>
    </section>
  );
};

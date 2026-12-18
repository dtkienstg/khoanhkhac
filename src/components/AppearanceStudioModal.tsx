import React, { useEffect } from "react";
import {
  X,
  Palette,
  LayoutGrid,
  Sparkles,
  Volume2,
  Printer,
  Download,
  RotateCcw,
  Check,
  Columns2,
  AlignJustify,
  Frame,
} from "lucide-react";
import {
  AmbientSoundId,
  AppearancePreferences,
  FeedLayoutMode,
  MomentPost,
} from "../types";
import {
  DEFAULT_APPEARANCE,
  LAYOUT_PRESETS,
  REVEAL_PRESETS,
  THEME_PRESETS,
} from "../utils/themePreferences";
import { AMBIENT_SOUNDS } from "../utils/ambientAudio";

interface AppearanceStudioModalProps {
  isOpen: boolean;
  preferences: AppearancePreferences;
  ambientSound: AmbientSoundId;
  ambientVolume: number;
  postsCount: number;
  onChangePreferences: (next: AppearancePreferences) => void;
  onChangeAmbientSound: (sound: AmbientSoundId) => void;
  onChangeAmbientVolume: (vol: number) => void;
  onExportBackupJson: () => void;
  onPrintBook: () => void;
  onClose: () => void;
  posts?: MomentPost[];
}

export const AppearanceStudioModal: React.FC<AppearanceStudioModalProps> = ({
  isOpen,
  preferences,
  ambientSound,
  ambientVolume,
  postsCount,
  onChangePreferences,
  onChangeAmbientSound,
  onChangeAmbientVolume,
  onExportBackupJson,
  onPrintBook,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const layoutIcon = (id: FeedLayoutMode) => {
    switch (id) {
      case "editorial":
        return <LayoutGrid className="w-4 h-4" />;
      case "masonry":
        return <Columns2 className="w-4 h-4" />;
      case "timeline":
        return <AlignJustify className="w-4 h-4" />;
      case "polaroid":
        return <Frame className="w-4 h-4" />;
    }
  };

  const toggleEffect = (
    key: "spotlightCursor" | "filmGrain" | "kenBurns" | "lightboxGlow" | "cardTilt"
  ) => {
    onChangePreferences({
      ...preferences,
      effects: {
        ...preferences.effects,
        [key]: !preferences.effects[key],
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-stretch sm:justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-appearance-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lumina-modal-panel w-full sm:max-w-md max-h-[90dvh] sm:max-h-full bg-[var(--lumina-surface)] text-[var(--lumina-ink)] border-t sm:border-t-0 sm:border-l border-[var(--lumina-border)] rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-accent)]">
              Studio Trải Nghiệm · Lumina
            </p>
            <h2
              id="studio-appearance-title"
              className="font-serif text-[24px] font-normal leading-tight"
            >
              Giao diện, Hiệu ứng &amp; Âm thanh
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng studio giao diện"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Controls */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 pb-safe">
          {/* 1. 5 Color Themes */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-[11px] font-medium tracking-[0.16em] uppercase text-[var(--lumina-muted)] inline-flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                <span>5 Bảng màu Không gian</span>
              </h3>
              <button
                type="button"
                onClick={() => onChangePreferences(DEFAULT_APPEARANCE)}
                className="text-[10px] tracking-[0.12em] uppercase text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Mặc định</span>
              </button>
            </div>

            <div className="space-y-2">
              {THEME_PRESETS.map((theme) => {
                const active = preferences.theme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() =>
                      onChangePreferences({ ...preferences, theme: theme.id })
                    }
                    className={`w-full p-3 border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                      active
                        ? "border-[var(--lumina-accent)] bg-[var(--lumina-surface-alt)]"
                        : "border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="flex items-center shrink-0 border border-black/15"
                        aria-hidden="true"
                      >
                        {theme.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="w-4 h-7 block"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[var(--lumina-ink)] truncate">
                          {theme.name}
                        </p>
                        <p className="text-[11px] text-[var(--lumina-muted)] truncate">
                          {theme.subtitle}
                        </p>
                      </div>
                    </div>
                    {active && (
                      <Check className="w-4 h-4 text-[var(--lumina-accent)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. 4 Feed Layouts */}
          <section className="space-y-3 pt-2 border-t border-[var(--lumina-border)]">
            <h3 className="text-[11px] font-medium tracking-[0.16em] uppercase text-[var(--lumina-muted)] inline-flex items-center gap-1.5">
              <LayoutGrid className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
              <span>4 Bố cục Trình bày Bảng tin</span>
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {LAYOUT_PRESETS.map((layout) => {
                const active = preferences.layout === layout.id;
                return (
                  <button
                    key={layout.id}
                    type="button"
                    onClick={() =>
                      onChangePreferences({ ...preferences, layout: layout.id })
                    }
                    className={`p-3 border text-left transition-colors cursor-pointer space-y-1.5 ${
                      active
                        ? "border-[var(--lumina-accent)] bg-[var(--lumina-surface-alt)]"
                        : "border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)]"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[var(--lumina-accent)]">
                      {layoutIcon(layout.id)}
                      {active && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <p className="text-[13px] font-medium text-[var(--lumina-ink)]">
                      {layout.name}
                    </p>
                    <p className="text-[11px] text-[var(--lumina-muted)] leading-snug">
                      {layout.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Visual & Motion Effects */}
          <section className="space-y-3 pt-2 border-t border-[var(--lumina-border)]">
            <h3 className="text-[11px] font-medium tracking-[0.16em] uppercase text-[var(--lumina-muted)] inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
              <span>Hiệu ứng Chuyển động &amp; Ánh sáng</span>
            </h3>

            {/* Reveal Style Picker */}
            <div className="space-y-1.5">
              <span className="block text-[11px] text-[var(--lumina-muted)]">
                Hiệu ứng xuất hiện khi cuộn trang
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {REVEAL_PRESETS.map((rev) => {
                  const active = preferences.effects.revealStyle === rev.id;
                  return (
                    <button
                      key={rev.id}
                      type="button"
                      onClick={() =>
                        onChangePreferences({
                          ...preferences,
                          effects: {
                            ...preferences.effects,
                            revealStyle: rev.id,
                          },
                        })
                      }
                      className={`min-h-[40px] px-2 text-[11px] font-medium border transition-colors cursor-pointer ${
                        active
                          ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                          : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                      }`}
                    >
                      {rev.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual GPU-friendly toggles */}
            <div className="space-y-1.5">
              {(
                [
                  {
                    key: "filmGrain",
                    label: "Chất phim Analog (Film Grain)",
                    desc: "Phủ lớp hạt nhiễu phim Leica dịu nhẹ lên toàn trang",
                  },
                  {
                    key: "kenBurns",
                    label: "Nhịp thở Ken Burns ảnh bìa",
                    desc: "Ảnh bìa Hero chuyển động thu phóng chậm rãi",
                  },
                  {
                    key: "lightboxGlow",
                    label: "Hào quang màu theo ảnh (Lightbox)",
                    desc: "Nền xem ảnh tỏa ánh sáng đồng điệu tông màu ảnh",
                  },
                  {
                    key: "cardTilt",
                    label: "Nghiêng 3D & Góc máy ảnh (Desktop)",
                    desc: "Hiệu ứng nghiêng quang học khi rê chuột qua khung hình",
                  },
                  {
                    key: "spotlightCursor",
                    label: "Vầng sáng theo con trỏ (Desktop)",
                    desc: "Vầng sáng ấm mượt mà di chuyển theo chuột",
                  },
                ] as const
              ).map((item) => {
                const enabled = preferences.effects[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => toggleEffect(item.key)}
                    className="w-full p-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] hover:border-[var(--lumina-accent)] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] font-medium text-[var(--lumina-ink)]">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[var(--lumina-muted)] leading-snug">
                        {item.desc}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 w-10 h-5 rounded-full relative transition-colors ${
                        enabled
                          ? "bg-[var(--lumina-accent)]"
                          : "bg-[var(--lumina-border)]"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                          enabled ? "translate-x-5" : "translate-x-0.5"
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Ambient Soundscape Synthesizer */}
          <section className="space-y-3 pt-2 border-t border-[var(--lumina-border)]">
            <h3 className="text-[11px] font-medium tracking-[0.16em] uppercase text-[var(--lumina-muted)] inline-flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
              <span>Âm thanh Không gian Thư giãn</span>
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {AMBIENT_SOUNDS.map((snd) => {
                const active = ambientSound === snd.id;
                return (
                  <button
                    key={snd.id}
                    type="button"
                    onClick={() => onChangeAmbientSound(snd.id)}
                    className={`p-3 border text-left transition-colors cursor-pointer ${
                      active
                        ? "border-[var(--lumina-accent)] bg-[var(--lumina-surface-alt)]"
                        : "border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)]"
                    }`}
                  >
                    <p className="text-[12px] font-medium text-[var(--lumina-ink)]">
                      {snd.name}
                    </p>
                    <p className="text-[10px] text-[var(--lumina-muted)] mt-0.5 leading-snug">
                      {snd.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {ambientSound !== "off" && (
              <div className="flex items-center gap-3 px-3 py-2 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)]">
                <span className="text-[11px] text-[var(--lumina-muted)] shrink-0">
                  Âm lượng
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={0.85}
                  step={0.05}
                  value={ambientVolume}
                  onChange={(e) => onChangeAmbientVolume(Number(e.target.value))}
                  aria-label="Âm lượng không gian"
                  className="flex-1 accent-[var(--lumina-accent)] cursor-pointer"
                />
                <span className="text-[11px] tabular-nums text-[var(--lumina-ink)] w-9 text-right">
                  {Math.round((ambientVolume / 0.85) * 100)}%
                </span>
              </div>
            )}
          </section>

          {/* 5. Print Book & Backup Export */}
          <section className="space-y-2.5 pt-2 border-t border-[var(--lumina-border)]">
            <h3 className="text-[11px] font-medium tracking-[0.16em] uppercase text-[var(--lumina-muted)]">
              Xuất bản &amp; Sao lưu ({postsCount} khoảnh khắc)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  window.setTimeout(onPrintBook, 150);
                }}
                className="min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4 text-[var(--lumina-accent)]" />
                <span>In / Lưu PDF Sách</span>
              </button>

              <button
                type="button"
                onClick={onExportBackupJson}
                className="min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.1em] uppercase inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Download className="w-4 h-4 text-[var(--lumina-accent)]" />
                <span>Tải sao lưu JSON</span>
              </button>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 border-t border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[44px] bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
          >
            Áp dụng &amp; Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Save,
  Loader2,
  Upload,
  RotateCcw,
  Plus,
  Trash2,
  AlertCircle,
} from "lucide-react";
import { DEFAULT_SITE_CONTENT, normalizeAssetUrl } from "../data/samplePosts";
import { SiteContent, SiteEditorTab } from "../types";
import { compressImageToJpeg } from "../utils/imageProcessor";
import { uploadHeroImageToStorage } from "../services/momentService";

interface SiteEditorModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  initialTab: SiteEditorTab;
  siteContent: SiteContent;
  firebaseUid: string | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onSaveSiteContent: (content: SiteContent) => Promise<void>;
}

const TABS: { key: SiteEditorTab; label: string }[] = [
  { key: "brand", label: "Đầu trang" },
  { key: "hero", label: "Ảnh bìa Hero" },
  { key: "sections", label: "Các mục & Dải chữ" },
  { key: "footer", label: "Chân trang" },
];

export const SiteEditorModal: React.FC<SiteEditorModalProps> = ({
  isOpen,
  isAdmin,
  initialTab,
  siteContent,
  firebaseUid,
  onClose,
  onOpenAuth,
  onSaveSiteContent,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [activeTab, setActiveTab] = useState<SiteEditorTab>(initialTab);
  const [draft, setDraft] = useState<SiteContent>(siteContent);
  const [pendingHeroDataUrl, setPendingHeroDataUrl] = useState<string | null>(
    null
  );
  const [isCompressingHero, setIsCompressingHero] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setDraft(siteContent);
    setPendingHeroDataUrl(null);
    setErrorMsg("");
  }, [isOpen, initialTab, siteContent]);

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

  const handleHeroFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Vui lòng chọn tệp hình ảnh hợp lệ.");
      return;
    }

    setErrorMsg("");
    setIsCompressingHero(true);
    try {
      const compressed = await compressImageToJpeg(file, 1600, 0.84);
      setPendingHeroDataUrl(compressed.dataUrl);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể xử lý ảnh bìa."
      );
    } finally {
      setIsCompressingHero(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      onOpenAuth();
      setErrorMsg("Vui lòng đăng nhập tài khoản quản trị để lưu thay đổi.");
      return;
    }

    setIsSaving(true);
    setErrorMsg("");

    try {
      let nextHeroUrl = draft.heroImageUrl;
      if (pendingHeroDataUrl) {
        if (firebaseUid) {
          nextHeroUrl = await uploadHeroImageToStorage(
            pendingHeroDataUrl,
            firebaseUid
          );
        } else {
          nextHeroUrl = pendingHeroDataUrl;
        }
      }

      await onSaveSiteContent({
        ...draft,
        heroImageUrl: nextHeroUrl,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể lưu nội dung trang lúc này."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const updateMarqueeItem = (idx: number, val: string) => {
    setDraft((prev) => {
      const next = [...prev.marqueeItems];
      next[idx] = val;
      return { ...prev, marqueeItems: next };
    });
  };

  const addMarqueeItem = () => {
    if (draft.marqueeItems.length >= 6) return;
    setDraft((prev) => ({
      ...prev,
      marqueeItems: [...prev.marqueeItems, "Khoảnh khắc mới"],
    }));
  };

  const removeMarqueeItem = (idx: number) => {
    if (draft.marqueeItems.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      marqueeItems: prev.marqueeItems.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="site-editor-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-3xl max-h-[92dvh] sm:max-h-[94vh] bg-[var(--lumina-surface)] border border-[var(--lumina-border)] rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto mt-2.5 shrink-0" />
        {/* Header */}
        <div className="px-4 sm:px-7 py-3.5 sm:py-4 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-muted)]">
              Biên tập toàn trang · Firestore Sync
            </p>
            <h2
              id="site-editor-title"
              className="font-serif text-[24px] sm:text-[30px] text-[var(--lumina-ink)] leading-tight font-normal"
            >
              Chỉnh sửa nội dung trang web
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình sửa nội dung"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-7 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface)] flex items-center gap-4 overflow-x-auto no-scrollbar shrink-0">
          {TABS.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`min-h-[44px] px-1 text-[11px] font-medium tracking-[0.15em] uppercase whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--lumina-accent)] text-[var(--lumina-ink)]"
                    : "border-transparent text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <form
          id="site-editor-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-7 space-y-5"
        >
          {activeTab === "brand" && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Tên thương hiệu (Logo Header &amp; Footer)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.brandName}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, brandName: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[22px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Dòng mô tả thanh tiện ích trên cùng
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={draft.utilityBarText}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, utilityBarText: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>
            </div>
          )}

          {activeTab === "hero" && (
            <div className="space-y-4">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleHeroFile}
                className="hidden"
              />

              <div className="border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)]">
                    Ảnh bìa Hero tràn viền
                  </span>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={isCompressingHero}
                    className="min-h-[40px] px-4 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    {isCompressingHero ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Tải ảnh bìa mới</span>
                  </button>
                </div>

                <div className="aspect-[16/7] w-full bg-[var(--lumina-surface-muted)] overflow-hidden border border-[var(--lumina-border)]">
                  <img
                    src={
                      pendingHeroDataUrl ||
                      normalizeAssetUrl(draft.heroImageUrl) ||
                      DEFAULT_SITE_CONTENT.heroImageUrl
                    }
                    alt="Xem trước ảnh bìa Hero"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Nhãn dẫn đầu (Kicker)
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={draft.heroKicker}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, heroKicker: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Tiêu đề lớn (Headline)
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={240}
                  value={draft.heroTitle}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, heroTitle: e.target.value }))
                  }
                  className="w-full p-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[22px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Đoạn giới thiệu Hero
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={draft.heroDescription}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, heroDescription: e.target.value }))
                  }
                  className="w-full p-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[14px] leading-relaxed text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Nhãn nút xem nhật ký
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.heroSecondaryCta}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      heroSecondaryCta: e.target.value,
                    }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>
            </div>
          )}

          {activeTab === "sections" && (
            <div className="space-y-6">
              {/* Marquee Ribbon Items */}
              <div className="space-y-2.5 border-b border-[var(--lumina-border)] pb-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)]">
                    Dải chữ chạy ngang dưới ảnh bìa (tối đa 6 mục)
                  </span>
                  {draft.marqueeItems.length < 6 && (
                    <button
                      type="button"
                      onClick={addMarqueeItem}
                      className="min-h-[36px] px-3 border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] uppercase tracking-[0.12em] text-[var(--lumina-ink)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm dòng</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {draft.marqueeItems.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={item}
                        onChange={(e) => updateMarqueeItem(idx, e.target.value)}
                        className="flex-1 min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                      />
                      {draft.marqueeItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeMarqueeItem(idx)}
                          aria-label="Xóa dòng chữ chạy"
                          className="min-h-[44px] min-w-[44px] border border-[var(--lumina-border)] hover:border-[var(--lumina-error)] text-[var(--lumina-muted)] hover:text-[var(--lumina-error)] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Feed Section Headings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Nhãn phụ mục Bảng tin
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={draft.feedKicker}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, feedKicker: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Tiêu đề mục Bảng tin
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={draft.feedTitle}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, feedTitle: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[20px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
              </div>

              {/* Gallery Section Headings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Nhãn phụ mục Bộ sưu tập
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={draft.galleryKicker}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, galleryKicker: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Tiêu đề mục Bộ sưu tập
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={draft.galleryTitle}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, galleryTitle: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[20px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
              </div>

              {/* Stats Section Headings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Nhãn phụ mục Thống kê
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={draft.statsKicker}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, statsKicker: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    Tiêu đề mục Thống kê
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={draft.statsTitle}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, statsTitle: e.target.value }))
                    }
                    className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[20px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === "footer" && (
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Dòng giới thiệu bên cạnh tên thương hiệu (Footer trái)
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={draft.footerTagline}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, footerTagline: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>

              <div>
                <label className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5">
                  Ghi chú chân trang (Footer phải)
                </label>
                <input
                  type="text"
                  required
                  maxLength={240}
                  value={draft.footerNote}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, footerNote: e.target.value }))
                  }
                  className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="border border-[var(--lumina-error)]/40 bg-[var(--lumina-surface-alt)] p-3.5 flex items-start gap-2.5 text-[13px] text-[var(--lumina-error)]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Pinned Thumb-Zone Footer Controls */}
        <div className="shrink-0 px-4 sm:px-7 py-3 sm:py-4 border-t border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] pb-safe flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={() => {
              setDraft(DEFAULT_SITE_CONTENT);
              setPendingHeroDataUrl(null);
            }}
            className="min-h-[44px] px-3 sm:px-4 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)] text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.14em] uppercase inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Khôi phục mặc định</span>
            <span className="sm:hidden">Mặc định</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 flex-1 sm:flex-none justify-end">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 sm:px-5 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="site-editor-form"
              disabled={isSaving || isCompressingHero}
              className="flex-1 sm:flex-none min-h-[44px] px-5 sm:px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] disabled:opacity-50 text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] font-medium tracking-[0.14em] sm:tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Lưu trang web</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

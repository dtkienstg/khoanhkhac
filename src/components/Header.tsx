import React from "react";
import {
  Plus,
  BookOpen,
  Bookmark,
  BarChart3,
  LogIn,
  LogOut,
  Database,
  Pencil,
  KeyRound,
  Cloud,
  CloudOff,
  Compass,
  Palette,
} from "lucide-react";
import { SiteContent, SiteEditorTab, TabKey } from "../types";
import { PWAInstallButton } from "./PWAInstallButton";

interface HeaderProps {
  activeTab: TabKey;
  siteContent: SiteContent;
  isAdmin: boolean;
  isFirebaseAdmin: boolean;
  isEditMode: boolean;
  canSeedCloud: boolean;
  scrollProgress: number;
  isScrolled: boolean;
  totalMoments: number;
  savedCount: number;
  onSelectTab: (tab: TabKey) => void;
  onOpenUpload: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onToggleEditMode: () => void;
  onOpenSiteEditor: (tab: SiteEditorTab) => void;
  onSeedSamplesToCloud: () => void;
  onOpenAppearance: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  siteContent,
  isAdmin,
  isFirebaseAdmin,
  isEditMode,
  canSeedCloud,
  scrollProgress,
  isScrolled,
  totalMoments,
  savedCount,
  onSelectTab,
  onOpenUpload,
  onOpenAuth,
  onLogout,
  onToggleEditMode,
  onOpenSiteEditor,
  onSeedSamplesToCloud,
  onOpenAppearance,
}) => {
  const navItems: {
    key: TabKey;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    { key: "feed", label: "Bảng tin", icon: <BookOpen className="w-4 h-4" /> },
    {
      key: "gallery",
      label: "Bộ sưu tập",
      icon: <Bookmark className="w-4 h-4" />,
      count: savedCount,
    },
    { key: "stats", label: "Thống kê", icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const mobileNavItems: {
    key: TabKey;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    { key: "feed", label: "Bảng tin", icon: <BookOpen className="w-[18px] h-[18px]" /> },
    { key: "menus", label: "Chuyên mục", icon: <Compass className="w-[18px] h-[18px]" /> },
    {
      key: "gallery",
      label: "Đã lưu",
      icon: <Bookmark className="w-[18px] h-[18px]" />,
      count: savedCount,
    },
    { key: "stats", label: "Thống kê", icon: <BarChart3 className="w-[18px] h-[18px]" /> },
  ];

  return (
    <>
      {/* Compact Admin Utility Bar (single-line horizontal scroll on mobile so it never stacks) */}
      {isAdmin && (
        <div className="lumina-no-print bg-[var(--lumina-surface-muted)] border-b border-[var(--lumina-border)] text-[var(--lumina-muted)] text-[10px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.14em] uppercase">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-10 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 shrink-0">
              <p className="whitespace-nowrap">
                Quản trị ·{" "}
                <span className="tabular-nums font-medium text-[var(--lumina-ink)]">
                  {totalMoments}
                </span>{" "}
                bài
              </p>
              {isEditMode && (
                <button
                  type="button"
                  onClick={() => onOpenSiteEditor("brand")}
                  className="min-h-[30px] px-2.5 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[10px] tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Sửa đầu trang
                </button>
              )}
            </div>

            <div className="flex items-center gap-3.5 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={onToggleEditMode}
                className={`min-h-[36px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  isEditMode
                    ? "text-[var(--lumina-accent)] font-semibold"
                    : "text-[var(--lumina-ink)] hover:text-[var(--lumina-accent)]"
                }`}
              >
                <Pencil className="w-3 h-3" />
                <span>{isEditMode ? "Đang sửa trang" : "Sửa trang"}</span>
              </button>

              <button
                type="button"
                onClick={onOpenAuth}
                className={`min-h-[36px] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                  isFirebaseAdmin
                    ? "text-[var(--lumina-accent)] hover:text-[var(--lumina-ink)]"
                    : "text-[var(--lumina-error)] hover:text-[var(--lumina-ink)]"
                }`}
              >
                {isFirebaseAdmin ? (
                  <Cloud className="w-3 h-3" />
                ) : (
                  <CloudOff className="w-3 h-3" />
                )}
                <span>
                  {isFirebaseAdmin ? "Cloud Sync" : "Chưa bật Cloud"}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[36px] inline-flex items-center gap-1.5 text-[var(--lumina-ink)] hover:text-[var(--lumina-accent)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Tài khoản</span>
              </button>

              {canSeedCloud && (
                <button
                  type="button"
                  onClick={onSeedSamplesToCloud}
                  className="min-h-[36px] inline-flex items-center gap-1.5 text-[var(--lumina-accent)] hover:text-[var(--lumina-ink)] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3 h-3" />
                  <span>Lưu 4 bài mẫu</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky Architectural Header */}
      <header
        style={{ backgroundColor: "var(--lumina-header-bg)" }}
        className={`lumina-no-print sticky top-0 z-40 backdrop-blur-md border-b border-[var(--lumina-border)] pt-safe transition-all duration-300 ${
          isScrolled ? "shadow-sm" : ""
        }`}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-8 h-12 md:h-[72px] flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Minimalist Diamond Logo + Wordmark */}
          <div className="flex items-center gap-1.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => {
                onSelectTab("feed");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-2 sm:gap-3 text-[var(--lumina-ink)] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[var(--lumina-accent)] shrink-0"
              >
                <path
                  d="M12 2L22 12L12 22L2 12L12 2Z"
                  stroke="currentColor"
                  strokeWidth="1.5"
                />
                <path
                  d="M12 6.5L17.5 12L12 17.5L6.5 12L12 6.5Z"
                  fill="currentColor"
                  fillOpacity="0.18"
                  stroke="currentColor"
                  strokeWidth="1"
                />
              </svg>
              <span className="font-serif text-[22px] sm:text-[26px] md:text-[30px] font-semibold tracking-tight leading-none">
                {siteContent.brandName}
              </span>
            </button>

            {isAdmin && isEditMode && (
              <button
                type="button"
                onClick={() => onOpenSiteEditor("brand")}
                aria-label="Sửa tên thương hiệu"
                className="min-h-[36px] min-w-[36px] border border-[var(--lumina-accent)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Zone 2: Desktop Navigation Tabs */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-6 lg:gap-8"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectTab(item.key)}
                  className={`relative min-h-[44px] px-1 inline-flex items-center gap-2 text-[11px] font-medium tracking-[0.18em] uppercase whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? "text-[var(--lumina-ink)]"
                      : "text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)]"
                  }`}
                >
                  <span>{item.label}</span>
                  {typeof item.count === "number" && (
                    <span className="tabular-nums text-[10px] text-[var(--lumina-accent)]">
                      ({item.count})
                    </span>
                  )}
                  <span
                    className={`absolute left-0 right-0 bottom-1.5 h-[1.5px] bg-[var(--lumina-accent)] transition-transform duration-200 origin-left ${
                      isActive ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Studio + PWA Install + Admin Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAppearance}
              aria-label="Tùy biến giao diện, hiệu ứng và âm thanh"
              title="Giao diện, hiệu ứng & âm thanh"
              className="min-h-[40px] min-w-[40px] md:min-h-[44px] px-2.5 sm:px-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[var(--lumina-ink)] text-[10px] sm:text-[11px] font-medium tracking-[0.12em] uppercase inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
            >
              <Palette className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
              <span className="hidden lg:inline">Giao diện</span>
            </button>

            <PWAInstallButton />

            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="min-h-[40px] md:min-h-[44px] px-3 sm:px-5 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Đăng ảnh</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Đăng xuất tài khoản Admin"
                  className="min-h-[40px] min-w-[40px] md:min-h-[44px] px-2.5 sm:px-4 border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[var(--lumina-ink)] text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] md:min-h-[44px] px-3 sm:px-5 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {/* Thin bronze scroll progress bar */}
        <div className="w-full h-[2px] bg-[var(--lumina-surface-muted)] overflow-hidden">
          <div
            className="h-full bg-[var(--lumina-accent)] origin-left transition-transform duration-75"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      {/* Mobile Bottom App Tab Bar (Natural Thumb Zone, 4 Destinations) */}
      <nav
        aria-label="Điều hướng ứng dụng di động"
        style={{ backgroundColor: "var(--lumina-header-bg)" }}
        className="lumina-no-print md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md border-t border-[var(--lumina-border)] pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          {mobileNavItems.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectTab(item.key)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer px-1 active:scale-95 ${
                  isActive
                    ? "text-[var(--lumina-accent)]"
                    : "text-[var(--lumina-muted)]"
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] bg-[var(--lumina-accent)]"
                    aria-hidden="true"
                  />
                )}
                {item.icon}
                <span className="text-[10px] font-medium tracking-[0.06em] uppercase whitespace-nowrap truncate max-w-full">
                  {item.label}
                  {typeof item.count === "number" ? ` (${item.count})` : ""}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};

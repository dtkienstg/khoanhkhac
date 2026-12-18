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
        <div className="bg-[#ECE8E0] border-b border-[#E2DDD5] text-[#8C8275] text-[10px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.14em] uppercase">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 h-10 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 shrink-0">
              <p className="whitespace-nowrap">
                Quản trị ·{" "}
                <span className="tabular-nums font-medium text-[#1C1B19]">
                  {totalMoments}
                </span>{" "}
                bài
              </p>
              {isEditMode && (
                <button
                  type="button"
                  onClick={() => onOpenSiteEditor("brand")}
                  className="min-h-[30px] px-2.5 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[10px] tracking-[0.12em] uppercase transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                    ? "text-[#8A6B49] font-semibold"
                    : "text-[#1C1B19] hover:text-[#8A6B49]"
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
                    ? "text-[#8A6B49] hover:text-[#1C1B19]"
                    : "text-[#8B2E2E] hover:text-[#1C1B19]"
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
                className="min-h-[36px] inline-flex items-center gap-1.5 text-[#1C1B19] hover:text-[#8A6B49] transition-colors whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-3 h-3" />
                <span>Tài khoản</span>
              </button>

              {canSeedCloud && (
                <button
                  type="button"
                  onClick={onSeedSamplesToCloud}
                  className="min-h-[36px] inline-flex items-center gap-1.5 text-[#8A6B49] hover:text-[#1C1B19] transition-colors whitespace-nowrap cursor-pointer"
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
        className={`sticky top-0 z-40 backdrop-blur-md border-b border-[#E2DDD5] pt-safe transition-all duration-300 ${
          isScrolled ? "bg-white/95 shadow-sm" : "bg-white/90"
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
              className="flex items-center gap-2 sm:gap-3 text-[#1C1B19] whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#8A6B49] shrink-0"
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
                className="min-h-[36px] min-w-[36px] border border-[#8A6B49] text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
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
                      ? "text-[#1C1B19]"
                      : "text-[#8C8275] hover:text-[#1C1B19]"
                  }`}
                >
                  <span>{item.label}</span>
                  {typeof item.count === "number" && (
                    <span className="tabular-nums text-[10px] text-[#8A6B49]">
                      ({item.count})
                    </span>
                  )}
                  <span
                    className={`absolute left-0 right-0 bottom-1.5 h-[1.5px] bg-[#8A6B49] transition-transform duration-200 origin-left ${
                      isActive ? "scale-x-100" : "scale-x-0"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: PWA Install + Admin Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <PWAInstallButton />
            {isAdmin ? (
              <>
                <button
                  type="button"
                  onClick={onOpenUpload}
                  className="min-h-[40px] md:min-h-[44px] px-3 sm:px-5 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Đăng ảnh</span>
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Đăng xuất tài khoản Admin"
                  className="min-h-[40px] min-w-[40px] md:min-h-[44px] px-2.5 sm:px-4 border border-[#E2DDD5] hover:border-[#1C1B19] text-[#1C1B19] text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đăng xuất</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[40px] md:min-h-[44px] px-3 sm:px-5 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase inline-flex items-center gap-1.5 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer active:scale-95"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Đăng nhập</span>
              </button>
            )}
          </div>
        </div>

        {/* Thin bronze scroll progress bar */}
        <div className="w-full h-[2px] bg-[#ECE8E0] overflow-hidden">
          <div
            className="h-full bg-[#8A6B49] origin-left transition-transform duration-75"
            style={{ transform: `scaleX(${scrollProgress})` }}
          />
        </div>
      </header>

      {/* Mobile Bottom App Tab Bar (Natural Thumb Zone, 4 Destinations) */}
      <nav
        aria-label="Điều hướng ứng dụng di động"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2DDD5] pb-safe"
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
                  isActive ? "text-[#8A6B49]" : "text-[#8C8275]"
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[2px] bg-[#8A6B49]"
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

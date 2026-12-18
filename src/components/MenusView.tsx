import React from "react";
import { ArrowRight, Clock, Compass, MapPin, Palette } from "lucide-react";
import { getPostImages } from "../data/samplePosts";
import {
  CaptionStyle,
  DetectedContext,
  MomentPost,
  TimeOfDayKey,
} from "../types";
import {
  ACTIVITY_MENUS,
  buildLocationMenus,
  getEffectiveTimeOfDay,
  MOOD_MENUS,
  TIME_OF_DAY_MENUS,
} from "../utils/momentMenus";

export interface SelectedMomentMenu {
  dimension: "time" | "activity" | "location" | "mood";
  key: string;
  title: string;
  subtitle: string;
  badgeText: string;
  predicate: (post: MomentPost) => boolean;
}

interface MenusViewProps {
  posts: MomentPost[];
  onSelectMenu: (selection: SelectedMomentMenu) => void;
  onViewAllFeed: () => void;
}

interface MenuCardVisualProps {
  coverUrl?: string;
  title: string;
  kicker: string;
  count: number;
  subtitle: string;
  onClick: () => void;
}

const MenuCard: React.FC<MenuCardVisualProps> = ({
  coverUrl,
  title,
  kicker,
  count,
  subtitle,
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md flex flex-col overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--lumina-accent)]"
    >
      <div className="aspect-[16/10] w-full bg-[var(--lumina-surface-muted)] overflow-hidden relative border-b border-[var(--lumina-border)]">
        {coverUrl ? (
          <img
            src={coverUrl}
            alt={title}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[var(--lumina-surface-alt)] text-[var(--lumina-muted)] px-4 text-center">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-[var(--lumina-accent)]/60"
            >
              <path
                d="M12 2L22 12L12 22L2 12L12 2Z"
                stroke="currentColor"
                strokeWidth="1.25"
              />
            </svg>
            <span className="text-[10px] tracking-[0.16em] uppercase">
              Đang chờ khoảnh khắc đầu tiên
            </span>
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.14em] uppercase text-[var(--lumina-muted)]">
            <span className="truncate">{kicker}</span>
            <span className="tabular-nums text-[var(--lumina-accent)] font-medium shrink-0">
              {count} bài
            </span>
          </div>

          <h3 className="font-serif text-[25px] sm:text-[27px] font-normal text-[var(--lumina-ink)] group-hover:text-[var(--lumina-accent)] transition-colors leading-tight">
            {title}
          </h3>

          <p className="text-[13px] text-[var(--lumina-muted)] leading-relaxed line-clamp-2">
            {subtitle}
          </p>
        </div>

        <div className="pt-2 border-t border-[var(--lumina-border-soft)] flex items-center justify-between text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-ink)] group-hover:text-[var(--lumina-accent)] transition-colors">
          <span>Mở menu này</span>
          <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
        </div>
      </div>
    </button>
  );
};

export const MenusView: React.FC<MenusViewProps> = ({
  posts,
  onSelectMenu,
  onViewAllFeed,
}) => {
  const locationMenus = React.useMemo(
    () => buildLocationMenus(posts),
    [posts]
  );

  const jumpToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-12">
      {/* Page Title & Quick Chapter Links */}
      <div className="border-b border-[var(--lumina-border)] pb-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-muted)] mb-2">
              Thư viện phân loại · Lumina
            </p>
            <h2 className="font-serif text-[34px] sm:text-[44px] font-normal text-[var(--lumina-ink)] leading-tight">
              Menu Khoảnh Khắc
            </h2>
            <p className="text-[14px] text-[var(--lumina-muted)] mt-2 leading-relaxed">
              Mỗi lát cắt ký ức được sắp xếp thành từng menu riêng biệt theo nhịp thời gian trong
              ngày, hoạt động thường nhật, tọa độ không gian và sắc thái ánh sáng.
            </p>
          </div>

          <button
            type="button"
            onClick={onViewAllFeed}
            className="min-h-[44px] px-5 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[11px] tracking-[0.16em] uppercase text-[var(--lumina-ink)] transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            Xem tất cả bảng tin ({posts.length})
          </button>
        </div>

        {/* Section Jump Strip (single-line scrollable on mobile) */}
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
          <button
            type="button"
            onClick={() => jumpToSection("menu-time-of-day")}
            className="min-h-[44px] px-4 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
            <span>01. Thời khắc trong ngày</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection("menu-activities")}
            className="min-h-[44px] px-4 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
            <span>02. Hoạt động &amp; Nhịp sống</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection("menu-locations")}
            className="min-h-[44px] px-4 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
            <span>03. Tọa độ &amp; Địa điểm</span>
          </button>

          <button
            type="button"
            onClick={() => jumpToSection("menu-moods")}
            className="min-h-[44px] px-4 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Palette className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
            <span>04. Sắc độ &amp; Cảm xúc</span>
          </button>
        </div>
      </div>

      {/* Menu 01: Thời Khắc Trong Ngày */}
      <div id="menu-time-of-day" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--lumina-border)] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-accent)] mb-1">
              Menu 01 · Nhịp ánh sáng tự nhiên
            </p>
            <h3 className="font-serif text-[28px] sm:text-[34px] text-[var(--lumina-ink)] font-normal leading-tight">
              Thời Khắc Trong Ngày
            </h3>
          </div>
          <p className="text-[13px] text-[var(--lumina-muted)]">
            Từ ánh nắng ban mai đến khi thành phố lên đèn
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {TIME_OF_DAY_MENUS.map((item) => {
            const matching = posts.filter(
              (p) => getEffectiveTimeOfDay(p) === (item.key as TimeOfDayKey)
            );
            const cover = matching[0] ? getPostImages(matching[0])[0] : undefined;
            return (
              <MenuCard
                key={item.key}
                coverUrl={cover}
                title={item.title}
                kicker={item.timeRange}
                count={matching.length}
                subtitle={item.poeticSubtitle}
                onClick={() =>
                  onSelectMenu({
                    dimension: "time",
                    key: item.key,
                    title: item.title,
                    subtitle: item.poeticSubtitle,
                    badgeText: `Thời khắc · ${item.timeRange}`,
                    predicate: (p) => getEffectiveTimeOfDay(p) === item.key,
                  })
                }
              />
            );
          })}
        </div>
      </div>

      {/* Menu 02: Hoạt Động & Nhịp Sống */}
      <div id="menu-activities" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--lumina-border)] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-accent)] mb-1">
              Menu 02 · Dấu ấn thường nhật
            </p>
            <h3 className="font-serif text-[28px] sm:text-[34px] text-[var(--lumina-ink)] font-normal leading-tight">
              Hoạt Động &amp; Nhịp Sống
            </h3>
          </div>
          <p className="text-[13px] text-[var(--lumina-muted)]">
            Những thói quen nhỏ bé tạo nên bản sắc mỗi ngày
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {ACTIVITY_MENUS.map((item) => {
            const matching = posts.filter(
              (p) => p.context === (item.key as DetectedContext)
            );
            const cover = matching[0] ? getPostImages(matching[0])[0] : undefined;
            return (
              <MenuCard
                key={item.key}
                coverUrl={cover}
                title={item.title}
                kicker={item.key}
                count={matching.length}
                subtitle={item.poeticSubtitle}
                onClick={() =>
                  onSelectMenu({
                    dimension: "activity",
                    key: item.key,
                    title: item.title,
                    subtitle: item.poeticSubtitle,
                    badgeText: `Hoạt động · ${item.key}`,
                    predicate: (p) => p.context === item.key,
                  })
                }
              />
            );
          })}
        </div>
      </div>

      {/* Menu 03: Tọa Độ & Không Gian */}
      <div id="menu-locations" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--lumina-border)] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-accent)] mb-1">
              Menu 03 · Nơi chốn đi qua
            </p>
            <h3 className="font-serif text-[28px] sm:text-[34px] text-[var(--lumina-ink)] font-normal leading-tight">
              Tọa Độ &amp; Không Gian
            </h3>
          </div>
          <p className="text-[13px] text-[var(--lumina-muted)]">
            Tự động tổng hợp theo từng địa điểm bạn đã ghé qua
          </p>
        </div>

        {locationMenus.length === 0 ? (
          <div className="bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-8 text-center text-[13px] text-[var(--lumina-muted)]">
            Chưa có địa điểm nào được gắn vào khoảnh khắc. Hãy thêm tên địa điểm khi đăng bài để
            hệ thống tự tạo menu tọa độ tại đây.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {locationMenus.map((item) => {
              const matching = posts.filter(item.matcher);
              const cover = matching[0] ? getPostImages(matching[0])[0] : undefined;
              return (
                <MenuCard
                  key={item.key}
                  coverUrl={cover}
                  title={item.title}
                  kicker={
                    item.kind === "space" ? "Không gian đặc trưng" : "Địa điểm ghi dấu"
                  }
                  count={matching.length}
                  subtitle={item.poeticSubtitle}
                  onClick={() =>
                    onSelectMenu({
                      dimension: "location",
                      key: item.key,
                      title: item.title,
                      subtitle: item.poeticSubtitle,
                      badgeText:
                        item.kind === "space"
                          ? "Không gian"
                          : "Địa điểm ghi dấu",
                      predicate: item.matcher,
                    })
                  }
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Menu 04: Sắc Độ & Tâm Trạng */}
      <div id="menu-moods" className="space-y-6 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 border-b border-[var(--lumina-border)] pb-4">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-accent)] mb-1">
              Menu 04 · Chất riêng khung hình
            </p>
            <h3 className="font-serif text-[28px] sm:text-[34px] text-[var(--lumina-ink)] font-normal leading-tight">
              Sắc Độ &amp; Cảm Xúc
            </h3>
          </div>
          <p className="text-[13px] text-[var(--lumina-muted)]">
            Phân tách theo giọng điệu lời bình và nhiệt độ ánh sáng
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {MOOD_MENUS.map((item) => {
            const matcher = (p: MomentPost) =>
              item.kind === "style"
                ? p.style === (item.value as CaptionStyle)
                : p.visualAnalysis.tone === item.value;
            const matching = posts.filter(matcher);
            const cover = matching[0] ? getPostImages(matching[0])[0] : undefined;
            return (
              <MenuCard
                key={item.key}
                coverUrl={cover}
                title={item.title}
                kicker={
                  item.kind === "style" ? `Phong cách · ${item.value}` : `Ánh sáng · ${item.value}`
                }
                count={matching.length}
                subtitle={item.poeticSubtitle}
                onClick={() =>
                  onSelectMenu({
                    dimension: "mood",
                    key: item.key,
                    title: item.title,
                    subtitle: item.poeticSubtitle,
                    badgeText:
                      item.kind === "style"
                        ? `Phong cách · ${item.value}`
                        : `Ánh sáng · ${item.value}`,
                    predicate: matcher,
                  })
                }
              />
            );
          })}
        </div>
      </div>
    </section>
  );
};

import React, { useEffect, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import {
  CaptionStyle,
  DetectedContext,
  MomentPost,
  SiteContent,
  SiteEditorTab,
} from "../types";
import { getDisplayDate } from "../utils/locationAndTime";
import { AiJournalStudio } from "./AiJournalStudio";

function useCountUp(target: number, duration = 680): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (reduced || target <= 0) {
      setValue(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

interface StatsViewProps {
  posts: MomentPost[];
  siteContent: SiteContent;
  isAdmin: boolean;
  isEditMode: boolean;
  onOpenSiteEditor: (tab: SiteEditorTab) => void;
  onFilterByStyle: (style: CaptionStyle) => void;
}

const ALL_STYLES: CaptionStyle[] = ["Thơ mộng", "Hài hước", "Tối giản", "Tích cực"];
const ALL_CONTEXTS: DetectedContext[] = [
  "Cà phê",
  "Hoàng hôn",
  "Ẩm thực",
  "Công việc",
  "Dạo phố",
  "Đời thường",
];

export const StatsView: React.FC<StatsViewProps> = ({
  posts,
  siteContent,
  isAdmin,
  isEditMode,
  onOpenSiteEditor,
  onFilterByStyle,
}) => {
  const [barsReady, setBarsReady] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setBarsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const stats = useMemo(() => {
    const totalMoments = posts.length;
    const uniqueDays = new Set(
      posts.map((p) => {
        const displayIso = getDisplayDate(p);
        const d = new Date(displayIso);
        return Number.isNaN(d.getTime()) ? displayIso : d.toISOString().slice(0, 10);
      })
    ).size;

    const totalLikes = posts.reduce((acc, p) => acc + p.likes, 0);
    const totalSaved = posts.filter((p) => p.isSaved).length;

    const styleCounts = ALL_STYLES.map((style) => {
      const count = posts.filter((p) => p.style === style).length;
      const pct = totalMoments > 0 ? Math.round((count / totalMoments) * 100) : 0;
      return { style, count, pct };
    });

    const contextCounts = ALL_CONTEXTS.map((ctx) => {
      const count = posts.filter((p) => p.context === ctx).length;
      const pct = totalMoments > 0 ? Math.round((count / totalMoments) * 100) : 0;
      return { ctx, count, pct };
    }).filter((item) => item.count > 0);

    return {
      totalMoments,
      uniqueDays,
      totalLikes,
      totalSaved,
      styleCounts,
      contextCounts,
    };
  }, [posts]);

  const animatedMoments = useCountUp(stats.totalMoments);
  const animatedDays = useCountUp(stats.uniqueDays);
  const animatedLikes = useCountUp(stats.totalLikes);
  const animatedSaved = useCountUp(stats.totalSaved);

  const kpiCards = [
    {
      label: "Tổng số khoảnh khắc",
      value: animatedMoments,
      unit: "bức ảnh",
    },
    {
      label: "Số ngày ghi dấu",
      value: animatedDays,
      unit: "ngày lưu giữ",
    },
    {
      label: "Tổng lượt thích",
      value: animatedLikes,
      unit: "yêu thích",
    },
    {
      label: "Số bài đã lưu",
      value: animatedSaved,
      unit: "trong bộ sưu tập",
    },
  ];

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-10">
      {/* Header */}
      <div className="border-b border-[var(--lumina-border)] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-muted)] mb-2">
            {siteContent.statsKicker}
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] font-normal text-[var(--lumina-ink)] leading-tight">
            {siteContent.statsTitle}
          </h2>
        </div>

        {isAdmin && isEditMode && (
          <button
            type="button"
            onClick={() => onOpenSiteEditor("sections")}
            className="min-h-[40px] px-4 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Sửa tiêu đề mục</span>
          </button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[var(--lumina-surface)] border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] p-4 sm:p-7 flex flex-col justify-between gap-3 sm:gap-4 transition-all duration-300 hover:-translate-y-0.5"
          >
            <span className="text-[10px] tracking-[0.14em] sm:tracking-[0.16em] uppercase text-[var(--lumina-muted)]">
              {kpi.label}
            </span>
            <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2.5">
              <span className="font-serif text-[34px] sm:text-[50px] leading-none text-[var(--lumina-ink)] tabular-nums">
                {kpi.value}
              </span>
              <span className="text-[11px] sm:text-[12px] text-[var(--lumina-muted)]">
                {kpi.unit}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Mood Distribution + Context Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mood Distribution Chart */}
        <div className="lg:col-span-7 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--lumina-border)] pb-4">
            <div>
              <p className="text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1">
                Biểu đồ phân bố tâm trạng
              </p>
              <h3 className="font-serif text-[26px] text-[var(--lumina-ink)] font-normal">
                Phong cách lời bình
              </h3>
            </div>
            <span className="text-[11px] text-[var(--lumina-muted)] hidden sm:inline">
              Bấm vào mục để lọc bảng tin
            </span>
          </div>

          <div className="space-y-4">
            {stats.styleCounts.map((item) => {
              const targetScale = barsReady
                ? Math.max(item.pct, item.count > 0 ? 4 : 0) / 100
                : 0;
              return (
                <button
                  key={item.style}
                  type="button"
                  onClick={() => onFilterByStyle(item.style)}
                  className="w-full text-left group cursor-pointer py-1.5"
                >
                  <div className="flex items-center justify-between text-[13px] mb-2">
                    <span className="font-medium text-[var(--lumina-ink)] group-hover:text-[var(--lumina-accent)] transition-colors">
                      {item.style}
                    </span>
                    <span className="text-[var(--lumina-muted)] tabular-nums">
                      {item.count} bài · {item.pct}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[var(--lumina-surface-alt)] border border-[var(--lumina-border)] overflow-hidden">
                    <div
                      className="w-full h-full bg-[var(--lumina-accent)] origin-left transition-transform duration-700 ease-out"
                      style={{ transform: `scaleX(${targetScale})` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Context Distribution */}
        <div className="lg:col-span-5 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-6 sm:p-8 space-y-5">
          <div className="border-b border-[var(--lumina-border)] pb-4">
            <p className="text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1">
              Chủ đề đời thường
            </p>
            <h3 className="font-serif text-[26px] text-[var(--lumina-ink)] font-normal">
              Ngữ cảnh nổi bật
            </h3>
          </div>

          {stats.contextCounts.length === 0 ? (
            <p className="text-[13px] text-[var(--lumina-muted)]">
              Chưa có dữ liệu ngữ cảnh.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.contextCounts.map((item) => (
                <div
                  key={item.ctx}
                  className="flex items-center justify-between text-[13px] border-b border-[var(--lumina-border-soft)] pb-2.5 last:border-b-0 last:pb-0"
                >
                  <span className="text-[var(--lumina-ink)]">{item.ctx}</span>
                  <span className="text-[var(--lumina-muted)] tabular-nums">
                    {item.count} bài ({item.pct}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Gemini AI Journal Digest & Q&A Companion */}
      <AiJournalStudio posts={posts} />
    </section>
  );
};

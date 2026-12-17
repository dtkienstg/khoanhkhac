import React, { useEffect, useMemo, useState } from "react";
import { Hash, Pencil } from "lucide-react";
import {
  CaptionStyle,
  DetectedContext,
  MomentPost,
  SiteContent,
  SiteEditorTab,
} from "../types";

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
  onFilterByHashtag: (tag: string) => void;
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
  onFilterByHashtag,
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
        const d = new Date(p.createdAt);
        return Number.isNaN(d.getTime()) ? p.createdAt : d.toISOString().slice(0, 10);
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

    const hashtagMap = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.hashtags) {
        const normalized = tag.toLowerCase();
        hashtagMap.set(normalized, (hashtagMap.get(normalized) ?? 0) + 1);
      }
    }

    const topHashtags = Array.from(hashtagMap.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return {
      totalMoments,
      uniqueDays,
      totalLikes,
      totalSaved,
      styleCounts,
      contextCounts,
      topHashtags,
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
      <div className="border-b border-[#E2DDD5] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C8275] mb-2">
            {siteContent.statsKicker}
          </p>
          <h2 className="font-serif text-[34px] sm:text-[42px] font-normal text-[#1C1B19] leading-tight">
            {siteContent.statsTitle}
          </h2>
        </div>

        {isAdmin && isEditMode && (
          <button
            type="button"
            onClick={() => onOpenSiteEditor("sections")}
            className="min-h-[40px] px-4 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Sửa tiêu đề mục</span>
          </button>
        )}
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {kpiCards.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#E2DDD5] hover:border-[#8A6B49] p-5 sm:p-7 flex flex-col justify-between gap-4 transition-all duration-300 hover:-translate-y-0.5"
          >
            <span className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275]">
              {kpi.label}
            </span>
            <div className="flex items-baseline gap-2.5">
              <span className="font-serif text-[42px] sm:text-[50px] leading-none text-[#1C1B19] tabular-nums">
                {kpi.value}
              </span>
              <span className="text-[12px] text-[#8C8275]">{kpi.unit}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Mood Distribution + Context Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Mood Distribution Chart */}
        <div className="lg:col-span-7 bg-white border border-[#E2DDD5] p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#E2DDD5] pb-4">
            <div>
              <p className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1">
                Biểu đồ phân bố tâm trạng
              </p>
              <h3 className="font-serif text-[26px] text-[#1C1B19] font-normal">
                Phong cách lời bình
              </h3>
            </div>
            <span className="text-[11px] text-[#8C8275] hidden sm:inline">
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
                    <span className="font-medium text-[#1C1B19] group-hover:text-[#8A6B49] transition-colors">
                      {item.style}
                    </span>
                    <span className="text-[#8C8275] tabular-nums">
                      {item.count} bài · {item.pct}%
                    </span>
                  </div>
                  <div className="w-full h-3 bg-[#F5F3EF] border border-[#E2DDD5] overflow-hidden">
                    <div
                      className="w-full h-full bg-[#8A6B49] origin-left transition-transform duration-700 ease-out"
                      style={{ transform: `scaleX(${targetScale})` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Context Distribution + Featured Hashtags */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white border border-[#E2DDD5] p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E2DDD5] pb-4">
              <p className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1">
                Chủ đề đời thường
              </p>
              <h3 className="font-serif text-[26px] text-[#1C1B19] font-normal">
                Ngữ cảnh nổi bật
              </h3>
            </div>

            {stats.contextCounts.length === 0 ? (
              <p className="text-[13px] text-[#8C8275]">Chưa có dữ liệu ngữ cảnh.</p>
            ) : (
              <div className="space-y-3">
                {stats.contextCounts.map((item) => (
                  <div
                    key={item.ctx}
                    className="flex items-center justify-between text-[13px] border-b border-[#F5F3EF] pb-2.5 last:border-b-0 last:pb-0"
                  >
                    <span className="text-[#1C1B19]">{item.ctx}</span>
                    <span className="text-[#8C8275] tabular-nums">
                      {item.count} bài ({item.pct}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-[#E2DDD5] p-6 sm:p-8 space-y-4 flex-1">
            <div className="border-b border-[#E2DDD5] pb-4">
              <p className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1">
                Từ khóa lưu trữ
              </p>
              <h3 className="font-serif text-[26px] text-[#1C1B19] font-normal">
                Hashtag nổi bật
              </h3>
            </div>

            {stats.topHashtags.length === 0 ? (
              <p className="text-[13px] text-[#8C8275]">Chưa có hashtag nào.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {stats.topHashtags.map((item) => (
                  <button
                    key={item.tag}
                    type="button"
                    onClick={() => onFilterByHashtag(item.tag)}
                    className="min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] hover:border-[#8A6B49] hover:bg-white text-[12px] text-[#1C1B19] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Hash className="w-3.5 h-3.5 text-[#8A6B49]" />
                    <span>{item.tag.replace(/^#/, "")}</span>
                    <span className="text-[#8C8275] tabular-nums ml-1">
                      ({item.count})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

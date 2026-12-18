import React, { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { requestAiRewrite, RewriteMode } from "../services/aiService";

interface AiRewriteBarProps {
  caption: string;
  context?: string;
  locationLabel?: string;
  getAuthToken: () => Promise<string | null>;
  onApplyRewrite: (newCaption: string, extraHashtags: string[]) => void;
  onError?: (msg: string) => void;
}

const REWRITE_OPTIONS: { mode: RewriteMode; label: string }[] = [
  { mode: "shorter", label: "Viết cô đọng" },
  { mode: "poetic", label: "Sâu lắng hơn" },
  { mode: "witty", label: "Hóm hỉnh hơn" },
  { mode: "story", label: "Tản văn 3 câu" },
  { mode: "bilingual", label: "Song ngữ Việt·Anh" },
];

export const AiRewriteBar: React.FC<AiRewriteBarProps> = ({
  caption,
  context,
  locationLabel,
  getAuthToken,
  onApplyRewrite,
  onError,
}) => {
  const [activeMode, setActiveMode] = useState<RewriteMode | null>(null);

  const handleRewrite = async (mode: RewriteMode) => {
    if (!caption.trim() || activeMode) return;
    const token = await getAuthToken();
    if (!token) {
      onError?.("Vui lòng đăng nhập Admin để dùng tính năng Biên tập viên AI.");
      return;
    }

    setActiveMode(mode);
    onError?.("");
    try {
      const result = await requestAiRewrite(
        {
          caption,
          mode,
          context,
          locationLabel,
        },
        token
      );
      onApplyRewrite(result.rewritten, result.extraHashtags);
    } catch (err: unknown) {
      onError?.(
        err instanceof Error ? err.message : "Không thể biên tập lời bình lúc này."
      );
    } finally {
      setActiveMode(null);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5 text-[10px] tracking-[0.14em] uppercase text-[var(--lumina-accent)]">
        <Sparkles className="w-3 h-3" />
        <span>Biến tấu nhanh bằng Gemini AI</span>
      </div>

      <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
        {REWRITE_OPTIONS.map((opt) => {
          const loading = activeMode === opt.mode;
          return (
            <button
              key={opt.mode}
              type="button"
              onClick={() => handleRewrite(opt.mode)}
              disabled={!caption.trim() || Boolean(activeMode)}
              className="min-h-[36px] px-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] hover:border-[var(--lumina-accent)] hover:bg-[var(--lumina-surface)] disabled:opacity-45 text-[11px] text-[var(--lumina-ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {loading && (
                <Loader2 className="w-3 h-3 animate-spin text-[var(--lumina-accent)]" />
              )}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

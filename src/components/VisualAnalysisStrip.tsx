import React, { useState } from "react";
import { Sun, Thermometer, Check } from "lucide-react";
import { VisualAnalysis } from "../types";

interface VisualAnalysisStripProps {
  analysis: VisualAnalysis;
  compact?: boolean;
  onColorCopied?: (hex: string) => void;
}

export const VisualAnalysisStrip: React.FC<VisualAnalysisStripProps> = ({
  analysis,
  compact = false,
  onColorCopied,
}) => {
  const [copiedHex, setCopiedHex] = useState<string>("");

  const handleCopyColor = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      setCopiedHex(hex);
      onColorCopied?.(hex);
      window.setTimeout(() => {
        setCopiedHex((prev) => (prev === hex ? "" : prev));
      }, 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className={`border-t border-[#E2DDD5] bg-[#FAF9F6] ${
        compact ? "px-4 py-3" : "px-5 py-4"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
        {/* Brightness & Color Temperature */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12px] text-[#1C1B19]">
          <div className="inline-flex items-center gap-2">
            <Sun className="w-3.5 h-3.5 text-[#8A6B49] shrink-0" />
            <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
              Độ sáng
            </span>
            <span className="font-medium tabular-nums">
              {analysis.brightness}% · {analysis.brightnessLabel}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <Thermometer className="w-3.5 h-3.5 text-[#8A6B49] shrink-0" />
            <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
              Sắc độ
            </span>
            <span className="font-medium">{analysis.tone}</span>
          </div>
        </div>

        {/* 3 Interactive Dominant Colors */}
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
            3 màu chủ đạo
          </span>
          <div className="flex items-center gap-1.5">
            {analysis.dominantColors.map((hex, index) => {
              const isCopied = copiedHex === hex;
              return (
                <button
                  key={`${hex}-${index}`}
                  type="button"
                  onClick={() => handleCopyColor(hex)}
                  title={`Sao chép mã màu ${hex}`}
                  aria-label={`Sao chép mã màu ${hex}`}
                  className="inline-flex items-center gap-1.5 px-1.5 py-1 hover:bg-white border border-transparent hover:border-[#E2DDD5] transition-all cursor-pointer group"
                >
                  <span
                    className="w-4 h-4 border border-[#E2DDD5] inline-flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110"
                    style={{ backgroundColor: hex }}
                  >
                    {isCopied && <Check className="w-2.5 h-2.5 text-white drop-shadow" />}
                  </span>
                  {!compact && (
                    <span className="text-[11px] font-mono tabular-nums text-[#8C8275] group-hover:text-[#1C1B19]">
                      {isCopied ? "Đã chép" : hex}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {analysis.visualNote && !compact && (
        <p className="mt-2.5 text-[13px] text-[#8C8275] leading-relaxed">
          {analysis.visualNote}
        </p>
      )}
    </div>
  );
};

import React from "react";
import { Sun, Thermometer } from "lucide-react";
import { VisualAnalysis } from "../types";

interface VisualAnalysisStripProps {
  analysis: VisualAnalysis;
  compact?: boolean;
}

export const VisualAnalysisStrip: React.FC<VisualAnalysisStripProps> = ({
  analysis,
  compact = false,
}) => {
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

        {/* 3 Dominant Colors */}
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
            3 màu chủ đạo
          </span>
          <div className="flex items-center gap-2">
            {analysis.dominantColors.map((hex, index) => (
              <div key={`${hex}-${index}`} className="inline-flex items-center gap-1.5">
                <span
                  className="w-4 h-4 border border-[#E2DDD5] inline-block shrink-0"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
                {!compact && (
                  <span className="text-[11px] font-mono tabular-nums text-[#8C8275]">
                    {hex}
                  </span>
                )}
              </div>
            ))}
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

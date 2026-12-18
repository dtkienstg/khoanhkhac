import React, { useState } from "react";
import {
  Clock,
  LocateFixed,
  Loader2,
  MapPin,
  Sparkles,
  X,
  Compass,
} from "lucide-react";
import { GeoCoordinates, TimeOfDayKey } from "../types";
import { TIME_OF_DAY_MENUS } from "../utils/momentMenus";
import {
  fetchDevicePosition,
  formatCoordinates,
  formatDecimalCoordinates,
  fromLocalDateTimeInputValue,
  inferTimeOfDayFromDate,
  parseCoordinateString,
  POPULAR_LOCATION_PRESETS,
  QUICK_TIME_PRESETS,
  reverseGeocodeCoordinates,
  toLocalDateTimeInputValue,
} from "../utils/locationAndTime";

interface LocationAndTimeFieldsProps {
  capturedAtIso: string;
  onChangeCapturedAtIso: (iso: string) => void;
  timeOfDay: "auto" | TimeOfDayKey;
  onChangeTimeOfDay: (val: "auto" | TimeOfDayKey) => void;
  allowAutoTimeOfDay?: boolean;
  locationLabel: string;
  onChangeLocationLabel: (val: string) => void;
  coordinates?: GeoCoordinates | null;
  onChangeCoordinates: (coords: GeoCoordinates | undefined) => void;
  aiSuggestedLocation?: string;
}

export const LocationAndTimeFields: React.FC<LocationAndTimeFieldsProps> = ({
  capturedAtIso,
  onChangeCapturedAtIso,
  timeOfDay,
  onChangeTimeOfDay,
  allowAutoTimeOfDay = true,
  locationLabel,
  onChangeLocationLabel,
  coordinates,
  onChangeCoordinates,
  aiSuggestedLocation,
}) => {
  const [isLocating, setIsLocating] = useState(false);
  const [isResolvingPlace, setIsResolvingPlace] = useState(false);
  const [geoError, setGeoError] = useState("");
  const [manualCoordInput, setManualCoordInput] = useState<string>(() =>
    coordinates ? formatDecimalCoordinates(coordinates) : ""
  );
  const [showCoordInput, setShowCoordInput] = useState<boolean>(() =>
    Boolean(coordinates)
  );
  const [activePresetId, setActivePresetId] = useState<string>("");

  const handleLocateGps = async () => {
    setGeoError("");
    setIsLocating(true);
    try {
      const pos = await fetchDevicePosition();
      onChangeCoordinates(pos);
      setManualCoordInput(formatDecimalCoordinates(pos));
      setShowCoordInput(true);

      const resolvedName = await reverseGeocodeCoordinates(pos.lat, pos.lng);
      onChangeLocationLabel(resolvedName);
    } catch (err: unknown) {
      setGeoError(
        err instanceof Error ? err.message : "Không thể lấy tọa độ GPS lúc này."
      );
    } finally {
      setIsLocating(false);
    }
  };

  const handleManualCoordChange = (raw: string) => {
    setManualCoordInput(raw);
    setGeoError("");
    if (!raw.trim()) {
      onChangeCoordinates(undefined);
      return;
    }
    const parsed = parseCoordinateString(raw);
    if (parsed) {
      onChangeCoordinates(parsed);
    }
  };

  const handleResolveManualCoords = async () => {
    const parsed = parseCoordinateString(manualCoordInput) || coordinates;
    if (!parsed) {
      setGeoError(
        "Định dạng tọa độ chưa hợp lệ. Ví dụ đúng: 10.7769, 106.7009"
      );
      return;
    }
    setGeoError("");
    setIsResolvingPlace(true);
    try {
      onChangeCoordinates(parsed);
      const resolvedName = await reverseGeocodeCoordinates(
        parsed.lat,
        parsed.lng
      );
      onChangeLocationLabel(resolvedName);
    } finally {
      setIsResolvingPlace(false);
    }
  };

  const handleClearCoordinates = () => {
    setManualCoordInput("");
    onChangeCoordinates(undefined);
    setGeoError("");
  };

  const handleQuickPreset = (presetId: string) => {
    const preset = QUICK_TIME_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const dt = preset.getDate();
    setActivePresetId(presetId);
    onChangeCapturedAtIso(dt.toISOString());
    if (presetId === "now" || presetId === "yesterday") {
      onChangeTimeOfDay(
        allowAutoTimeOfDay ? "auto" : inferTimeOfDayFromDate(dt)
      );
    } else {
      onChangeTimeOfDay(preset.suggestedTimeOfDay);
    }
  };

  const handleDateTimeInput = (localStr: string) => {
    setActivePresetId("");
    const iso = fromLocalDateTimeInputValue(localStr);
    onChangeCapturedAtIso(iso);
    onChangeTimeOfDay(
      allowAutoTimeOfDay ? "auto" : inferTimeOfDayFromDate(iso)
    );
  };

  return (
    <div className="space-y-4">
      {/* Section 1: Thời gian chọn nhanh */}
      <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#8A6B49]" />
            <span>Thời gian ghi dấu · Chọn nhanh</span>
          </span>
          <input
            type="datetime-local"
            aria-label="Chọn ngày giờ tùy chỉnh"
            value={toLocalDateTimeInputValue(capturedAtIso)}
            onChange={(e) => handleDateTimeInput(e.target.value)}
            className="min-h-[42px] sm:min-h-[38px] px-2.5 border border-[#E2DDD5] bg-white text-[16px] sm:text-[12px] text-[#1C1B19] tabular-nums focus:outline-none focus:border-[#8A6B49]"
          />
        </div>

        {/* Quick Time Presets */}
        <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {QUICK_TIME_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleQuickPreset(preset.id)}
                className={`min-h-[38px] px-3 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-[#8A6B49] border-[#8A6B49] text-white"
                    : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Buổi trong ngày chapter */}
        <div className="pt-1 border-t border-[#E2DDD5]/70 space-y-1.5">
          <span className="block text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
            Menu thời khắc hiển thị
          </span>
          <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {allowAutoTimeOfDay && (
              <button
                type="button"
                onClick={() => onChangeTimeOfDay("auto")}
                className={`min-h-[38px] px-3 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  timeOfDay === "auto"
                    ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                    : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                }`}
              >
                Tự động ({TIME_OF_DAY_MENUS.find(
                  (m) => m.key === inferTimeOfDayFromDate(capturedAtIso)
                )?.shortLabel})
              </button>
            )}
            {TIME_OF_DAY_MENUS.map((t) => {
              const active = timeOfDay === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => onChangeTimeOfDay(t.key)}
                  className={`min-h-[38px] px-3 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                      : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                  }`}
                >
                  {t.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 2: Tọa độ & Địa điểm (GPS hoặc Tự nhập) */}
      <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#8A6B49]" />
            <span>Tọa độ &amp; Địa điểm</span>
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLocateGps}
              disabled={isLocating}
              className="min-h-[40px] px-3 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-50 text-white text-[10px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LocateFixed className="w-3.5 h-3.5" />
              )}
              <span>{isLocating ? "Đang định vị..." : "Lấy định vị GPS"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCoordInput((v) => !v)}
              className="min-h-[40px] px-3 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] text-[#1C1B19] text-[10px] font-medium tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#8A6B49]" />
              <span>{showCoordInput ? "Ẩn tọa độ số" : "Tự nhập tọa độ"}</span>
            </button>
          </div>
        </div>

        {/* Location label text input */}
        <div className="space-y-2">
          <input
            type="text"
            value={locationLabel}
            onChange={(e) => {
              const val = e.target.value;
              onChangeLocationLabel(val);
              const maybeCoords = parseCoordinateString(val);
              if (maybeCoords) {
                onChangeCoordinates(maybeCoords);
                setManualCoordInput(formatDecimalCoordinates(maybeCoords));
              }
            }}
            placeholder="Nhập tên nơi chốn (VD: Quận 3, Sài Gòn) hoặc bấm Lấy định vị GPS..."
            className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
          />

          {/* AI suggested location quick apply */}
          {aiSuggestedLocation &&
            aiSuggestedLocation.trim() &&
            aiSuggestedLocation.trim() !== locationLabel.trim() && (
              <button
                type="button"
                onClick={() => onChangeLocationLabel(aiSuggestedLocation.trim())}
                className="min-h-[36px] px-3 border border-[#8A6B49]/50 bg-white hover:bg-[#F5F3EF] text-[#8A6B49] text-[11px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Dùng địa điểm Gemini gợi ý: {aiSuggestedLocation}</span>
              </button>
            )}

          {/* Quick preset locations */}
          <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {POPULAR_LOCATION_PRESETS.map((place) => (
              <button
                key={place}
                type="button"
                onClick={() => onChangeLocationLabel(place)}
                className={`min-h-[34px] px-2.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  locationLabel.trim() === place
                    ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                    : "bg-white border-[#E2DDD5] text-[#8C8275] hover:text-[#1C1B19] hover:border-[#8A6B49]"
                }`}
              >
                {place}
              </button>
            ))}
          </div>
        </div>

        {/* Manual / GPS Coordinates input & preview */}
        {showCoordInput && (
          <div className="pt-2 border-t border-[#E2DDD5]/70 space-y-2">
            <label className="block text-[10px] tracking-[0.14em] uppercase text-[#8C8275]">
              Tọa độ Vĩ độ, Kinh độ (GPS hoặc tự nhập)
            </label>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <input
                type="text"
                value={manualCoordInput}
                onChange={(e) => handleManualCoordChange(e.target.value)}
                placeholder="VD: 10.7769, 106.7009"
                className="flex-1 min-w-[180px] min-h-[42px] px-3 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] tabular-nums text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
              />
              <button
                type="button"
                onClick={handleResolveManualCoords}
                disabled={isResolvingPlace || !manualCoordInput.trim()}
                className="min-h-[42px] px-3 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] disabled:opacity-45 text-[10px] font-medium tracking-[0.12em] uppercase text-[#1C1B19] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isResolvingPlace && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Tìm tên nơi</span>
              </button>
              {(coordinates || manualCoordInput) && (
                <button
                  type="button"
                  onClick={handleClearCoordinates}
                  aria-label="Xóa tọa độ"
                  className="min-h-[42px] min-w-[42px] border border-[#E2DDD5] bg-white hover:border-[#8B2E2E] text-[#8C8275] hover:text-[#8B2E2E] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {coordinates && (
              <p className="text-[11px] text-[#8A6B49] tabular-nums">
                Đã gắn tọa độ chuẩn: {formatCoordinates(coordinates)}
              </p>
            )}
          </div>
        )}

        {geoError && (
          <p className="text-[12px] text-[#8B2E2E] bg-white border border-[#8B2E2E]/35 px-3 py-2">
            {geoError}
          </p>
        )}
      </div>
    </div>
  );
};

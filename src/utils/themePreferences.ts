import {
  AppearancePreferences,
  FeedLayoutMode,
  RevealStyle,
  ThemeId,
} from "../types";

export interface ThemePreset {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: [string, string, string]; // [background, surface, accent]
}

export interface LayoutPreset {
  id: FeedLayoutMode;
  name: string;
  description: string;
}

export interface RevealPreset {
  id: RevealStyle;
  name: string;
  description: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "ivory",
    name: "Đá Vôi Sáng",
    subtitle: "Mặc định · Thanh nhã, sáng ấm cổ điển",
    isDark: false,
    swatches: ["#F5F3EF", "#FFFFFF", "#8A6B49"],
  },
  {
    id: "darkroom",
    name: "Phòng Tối Noir",
    subtitle: "Tương phản cao · Ánh đồng ấm trên nền tối",
    isDark: true,
    swatches: ["#121110", "#1B1916", "#C89B6E"],
  },
  {
    id: "sepia",
    name: "Giấy Cổ Sepia",
    subtitle: "Hoài niệm · Giấy bông ấm & nâu đất nung",
    isDark: false,
    swatches: ["#EFE5D3", "#FAF4E8", "#8B4E24"],
  },
  {
    id: "nordic",
    name: "Sương Mai Bắc Âu",
    subtitle: "Hiện đại · Xám sương & xanh thép tĩnh lặng",
    isDark: false,
    swatches: ["#EEF2F5", "#FFFFFF", "#3A6278"],
  },
  {
    id: "matcha",
    name: "Trà Xanh Rêu",
    subtitle: "Thiên nhiên · Men ngọc dịu & xanh rêu mộc",
    isDark: false,
    swatches: ["#EFF2EC", "#FAFBF8", "#4F6F52"],
  },
];

export const LAYOUT_PRESETS: LayoutPreset[] = [
  {
    id: "editorial",
    name: "Tạp chí",
    description: "Bài tiêu điểm lớn + lưới 2 cột chuẩn mực",
  },
  {
    id: "masonry",
    name: "Triển lãm",
    description: "Tường ảnh đa tầng nhịp nhàng theo độ dài câu chữ",
  },
  {
    id: "timeline",
    name: "Dòng thời gian",
    description: "Trục ký ức một cột kể chuyện nối tiếp",
  },
  {
    id: "polaroid",
    name: "Polaroid",
    description: "Khung ảnh bo dày phong cách phim rửa tay cổ điển",
  },
];

export const REVEAL_PRESETS: RevealPreset[] = [
  {
    id: "curtain",
    name: "Kéo rèm ảnh",
    description: "Khung hình trượt mở mềm mại khi cuộn",
  },
  {
    id: "fade",
    name: "Nổi dịu nhẹ",
    description: "Hiện dần nhẹ nhàng, êm mắt trên di động",
  },
  {
    id: "darkroom",
    name: "Tráng phim",
    description: "Hiệu ứng sáng nét dần như ảnh trong phòng tối",
  },
];

export const DEFAULT_APPEARANCE: AppearancePreferences = {
  theme: "ivory",
  layout: "editorial",
  effects: {
    spotlightCursor: true,
    filmGrain: false,
    kenBurns: true,
    lightboxGlow: true,
    cardTilt: true,
    revealStyle: "curtain",
  },
};

const STORAGE_KEY = "lumina_appearance_v1";

export function loadAppearancePreferences(): AppearancePreferences {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearancePreferences>;
    const validTheme = THEME_PRESETS.some((t) => t.id === parsed.theme)
      ? (parsed.theme as ThemeId)
      : DEFAULT_APPEARANCE.theme;
    const validLayout = LAYOUT_PRESETS.some((l) => l.id === parsed.layout)
      ? (parsed.layout as FeedLayoutMode)
      : DEFAULT_APPEARANCE.layout;
    const validReveal = REVEAL_PRESETS.some(
      (r) => r.id === parsed.effects?.revealStyle
    )
      ? (parsed.effects!.revealStyle as RevealStyle)
      : DEFAULT_APPEARANCE.effects.revealStyle;

    return {
      theme: validTheme,
      layout: validLayout,
      effects: {
        spotlightCursor:
          typeof parsed.effects?.spotlightCursor === "boolean"
            ? parsed.effects.spotlightCursor
            : DEFAULT_APPEARANCE.effects.spotlightCursor,
        filmGrain:
          typeof parsed.effects?.filmGrain === "boolean"
            ? parsed.effects.filmGrain
            : DEFAULT_APPEARANCE.effects.filmGrain,
        kenBurns:
          typeof parsed.effects?.kenBurns === "boolean"
            ? parsed.effects.kenBurns
            : DEFAULT_APPEARANCE.effects.kenBurns,
        lightboxGlow:
          typeof parsed.effects?.lightboxGlow === "boolean"
            ? parsed.effects.lightboxGlow
            : DEFAULT_APPEARANCE.effects.lightboxGlow,
        cardTilt:
          typeof parsed.effects?.cardTilt === "boolean"
            ? parsed.effects.cardTilt
            : DEFAULT_APPEARANCE.effects.cardTilt,
        revealStyle: validReveal,
      },
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function saveAppearancePreferences(prefs: AppearancePreferences): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota issues
  }
}

export function applyAppearanceToDocument(prefs: AppearancePreferences): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", prefs.theme);
  root.setAttribute("data-reveal", prefs.effects.revealStyle);
  root.setAttribute("data-kenburns", prefs.effects.kenBurns ? "on" : "off");
}

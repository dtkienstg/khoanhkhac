export type CaptionStyle = "Thơ mộng" | "Hài hước" | "Tối giản" | "Tích cực";

export type ContextCategory =
  | "Tự động"
  | "Cà phê"
  | "Hoàng hôn"
  | "Ẩm thực"
  | "Công việc"
  | "Dạo phố"
  | "Đời thường";

export type DetectedContext = Exclude<ContextCategory, "Tự động">;

export type TimeOfDayKey = "ban-mai" | "giua-trua" | "hoang-hon" | "dem-tinh";

export type TimeQuickFilterKey = "all" | "today" | "week" | "month";

export type MenuDimensionKey = "all" | "time" | "activity" | "location" | "mood";

export type TabKey = "feed" | "menus" | "gallery" | "stats";

export type SiteEditorTab = "brand" | "hero" | "sections" | "footer";

export type ThemeId = "ivory" | "darkroom" | "sepia" | "nordic" | "matcha";

export type FeedLayoutMode = "editorial" | "masonry" | "timeline" | "polaroid";

export type RevealStyle = "curtain" | "fade" | "darkroom";

export type AmbientSoundId = "off" | "rain" | "cafe" | "night";

export interface EffectPreferences {
  spotlightCursor: boolean;
  filmGrain: boolean;
  kenBurns: boolean;
  lightboxGlow: boolean;
  cardTilt: boolean;
  revealStyle: RevealStyle;
}

export interface AppearancePreferences {
  theme: ThemeId;
  layout: FeedLayoutMode;
  effects: EffectPreferences;
}

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface SiteContent {
  brandName: string;
  utilityBarText: string;
  heroImageUrl: string;
  heroKicker: string;
  heroTitle: string;
  heroDescription: string;
  heroSecondaryCta: string;
  marqueeItems: string[];
  feedKicker: string;
  feedTitle: string;
  galleryKicker: string;
  galleryTitle: string;
  statsKicker: string;
  statsTitle: string;
  footerTagline: string;
  footerNote: string;
}

export interface VisualAnalysis {
  brightness: number; // 0 - 100
  brightnessLabel: string;
  tone: "Tông ấm" | "Tông trung tính" | "Tông lạnh";
  dominantColors: [string, string, string];
  visualNote?: string;
}

export interface CommentItem {
  id: string;
  author: string;
  content: string;
  createdAt: string;
  authorUid?: string;
}

export interface MomentPost {
  id: string;
  imageUrl: string;
  imageUrls?: string[];
  storagePath?: string;
  storagePaths?: string[];
  caption: string;
  hashtags: string[];
  style: CaptionStyle;
  context: DetectedContext;
  timeOfDay?: TimeOfDayKey;
  capturedAt?: string; // Optional user-picked ISO date-time for the moment
  createdAt: string; // Server timestamp ISO date string
  updatedAt?: string;
  locationLabel?: string;
  coordinates?: GeoCoordinates;
  likes: number;
  isLiked: boolean;
  isSaved: boolean;
  isPublished?: boolean;
  authorUid?: string;
  comments: CommentItem[];
  visualAnalysis: VisualAnalysis;
  isLocalSample?: boolean;
  isLocalOnly?: boolean;
}

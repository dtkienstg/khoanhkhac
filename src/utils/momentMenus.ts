import {
  CaptionStyle,
  DetectedContext,
  MomentPost,
  TimeOfDayKey,
} from "../types";

export interface TimeOfDayMenuMeta {
  key: TimeOfDayKey;
  title: string;
  shortLabel: string;
  timeRange: string;
  poeticSubtitle: string;
}

export interface ActivityMenuMeta {
  key: DetectedContext;
  title: string;
  shortLabel: string;
  poeticSubtitle: string;
}

export interface MoodMenuMeta {
  key: string;
  kind: "style" | "tone";
  value: CaptionStyle | "Tông ấm" | "Tông lạnh";
  title: string;
  shortLabel: string;
  poeticSubtitle: string;
}

export interface LocationMenuMeta {
  key: string;
  kind: "space" | "exact";
  title: string;
  shortLabel: string;
  poeticSubtitle: string;
  matcher: (post: MomentPost) => boolean;
}

export const TIME_OF_DAY_MENUS: TimeOfDayMenuMeta[] = [
  {
    key: "ban-mai",
    title: "Ban Mai & Nắng Sớm",
    shortLabel: "Ban Mai",
    timeRange: "05:00 – 10:59",
    poeticSubtitle: "Hơi thở đầu ngày khi nắng non vừa chạm hiên nhà và tách cà phê sớm.",
  },
  {
    key: "giua-trua",
    title: "Giữa Ngọ & Nắng Đứng",
    shortLabel: "Giữa Trưa",
    timeRange: "11:00 – 14:59",
    poeticSubtitle: "Khoảng lặng trong trẻo giữa ngày dưới ánh sáng rõ nét và thanh sạch.",
  },
  {
    key: "hoang-hon",
    title: "Chiều Tà & Giờ Vàng",
    shortLabel: "Chiều Tà",
    timeRange: "15:00 – 18:29",
    poeticSubtitle: "Khi sắc đồng hổ phách buông nhẹ trên mặt nước và góc phố cuối ngày.",
  },
  {
    key: "dem-tinh",
    title: "Phố Lên Đèn & Đêm Tĩnh",
    shortLabel: "Đêm Tĩnh",
    timeRange: "18:30 – 04:59",
    poeticSubtitle: "Ánh đèn vàng hội tụ trên mặt bàn gỗ giữa khoảng đêm sâu lắng.",
  },
];

export const ACTIVITY_MENUS: ActivityMenuMeta[] = [
  {
    key: "Cà phê",
    title: "Bên Tách Cà Phê",
    shortLabel: "Cà phê",
    poeticSubtitle: "Nhịp sống chậm lại cùng vị đắng dịu và chút nắng qua ô cửa.",
  },
  {
    key: "Ẩm thực",
    title: "Hương Vị & Bàn Ăn",
    shortLabel: "Ẩm thực",
    poeticSubtitle: "Sự ấm áp dung dị từ từng món ngon quen thuộc mỗi ngày.",
  },
  {
    key: "Dạo phố",
    title: "Bước Chân Dạo Phố",
    shortLabel: "Dạo phố",
    poeticSubtitle: "Những lát cắt tình cờ bắt gặp dọc theo hàng cây và vỉa hè.",
  },
  {
    key: "Hoàng hôn",
    title: "Đón Chiều & Gió Trời",
    shortLabel: "Đón chiều",
    poeticSubtitle: "Khoảnh khắc dừng chân lặng ngắm bầu trời đổi sắc.",
  },
  {
    key: "Công việc",
    title: "Góc Bàn & Ý Tưởng",
    shortLabel: "Sáng tạo",
    poeticSubtitle: "Sự tĩnh tại bên trang sổ mở, ánh đèn bàn và dòng suy nghĩ.",
  },
  {
    key: "Đời thường",
    title: "Chuyện Nhỏ Đời Thường",
    shortLabel: "Đời thường",
    poeticSubtitle: "Những mảnh ghép bình dị nhưng đáng cất giữ nhất.",
  },
];

export const MOOD_MENUS: MoodMenuMeta[] = [
  {
    key: "style:Thơ mộng",
    kind: "style",
    value: "Thơ mộng",
    title: "Vần Thơ Tĩnh Lặng",
    shortLabel: "Thơ mộng",
    poeticSubtitle: "Giàu chất tự sự, mềm mại theo từng vệt sáng và cảm xúc.",
  },
  {
    key: "style:Tối giản",
    kind: "style",
    value: "Tối giản",
    title: "Đường Nét Tối Giản",
    shortLabel: "Tối giản",
    poeticSubtitle: "Cô đọng, tinh khiết như một ghi chú kiến trúc ngắn gọn.",
  },
  {
    key: "style:Hài hước",
    kind: "style",
    value: "Hài hước",
    title: "Nét Duyên Đời Thường",
    shortLabel: "Hài hước",
    poeticSubtitle: "Hóm hỉnh nhẹ nhàng, gần gũi và đầy thiện cảm.",
  },
  {
    key: "style:Tích cực",
    kind: "style",
    value: "Tích cực",
    title: "Nắng Ấm Tích Cực",
    shortLabel: "Tích cực",
    poeticSubtitle: "Lan tỏa nguồn năng lượng dịu dàng và lòng biết ơn hiện tại.",
  },
  {
    key: "tone:Tông ấm",
    kind: "tone",
    value: "Tông ấm",
    title: "Sắc Ấm Hổ Phách",
    shortLabel: "Tông ấm",
    poeticSubtitle: "Những khung hình mang gam đồng, gỗ sồi và nắng chiều.",
  },
  {
    key: "tone:Tông lạnh",
    kind: "tone",
    value: "Tông lạnh",
    title: "Sắc Lạnh Chạng Vạng",
    shortLabel: "Tông lạnh",
    poeticSubtitle: "Không gian mang hơi thở xanh dịu, sương sớm và chiều mưa.",
  },
];

export function getEffectiveTimeOfDay(post: MomentPost): TimeOfDayKey {
  if (
    post.timeOfDay === "ban-mai" ||
    post.timeOfDay === "giua-trua" ||
    post.timeOfDay === "hoang-hon" ||
    post.timeOfDay === "dem-tinh"
  ) {
    return post.timeOfDay;
  }

  if (post.context === "Hoàng hôn") return "hoang-hon";

  const dt = new Date(post.capturedAt || post.createdAt);
  const hour = Number.isNaN(dt.getTime()) ? 9 : dt.getHours();
  if (hour >= 5 && hour < 11) return "ban-mai";
  if (hour >= 11 && hour < 15) return "giua-trua";
  if (hour >= 15 && hour < 19) return "hoang-hon";
  return "dem-tinh";
}

export function matchesQuickTimeFilter(
  post: MomentPost,
  filter: "all" | "today" | "week" | "month"
): boolean {
  if (filter === "all") return true;
  const dt = new Date(post.capturedAt || post.createdAt);
  if (Number.isNaN(dt.getTime())) return false;
  const now = new Date();
  if (filter === "today") {
    return (
      dt.getFullYear() === now.getFullYear() &&
      dt.getMonth() === now.getMonth() &&
      dt.getDate() === now.getDate()
    );
  }
  const diffDays = (now.getTime() - dt.getTime()) / (1000 * 60 * 60 * 24);
  if (filter === "week") return diffDays >= -1 && diffDays <= 7;
  if (filter === "month") return diffDays >= -1 && diffDays <= 31;
  return true;
}

export function getTimeOfDayMeta(key: TimeOfDayKey): TimeOfDayMenuMeta {
  return (
    TIME_OF_DAY_MENUS.find((m) => m.key === key) ?? TIME_OF_DAY_MENUS[0]
  );
}

export function getActivityMenuMeta(context: DetectedContext): ActivityMenuMeta {
  return ACTIVITY_MENUS.find((m) => m.key === context) ?? ACTIVITY_MENUS[5];
}

export function buildLocationMenus(posts: MomentPost[]): LocationMenuMeta[] {
  const spaceMenus: LocationMenuMeta[] = [
    {
      key: "space:pho-thi",
      kind: "space",
      title: "Phố Thị & Quán Quen",
      shortLabel: "Phố thị",
      poeticSubtitle: "Những góc đường, tiệm cà phê và phố cổ rộn ràng nhịp sống.",
      matcher: (p) => {
        const txt = `${p.locationLabel ?? ""} ${p.context} ${p.caption}`.toLowerCase();
        return /quận|phố|sài gòn|hà nội|cà phê|tiệm|quán|đường/.test(txt);
      },
    },
    {
      key: "space:thien-nhien",
      kind: "space",
      title: "Ven Sông & Gió Trời",
      shortLabel: "Ngoài trời",
      poeticSubtitle: "Mặt nước, bến bờ, bầu trời rộng mở và không gian thoáng đãng.",
      matcher: (p) => {
        const txt = `${p.locationLabel ?? ""} ${p.context} ${p.caption}`.toLowerCase();
        return /sông|biển|bờ|hoàng hôn|núi|vườn|công viên|trời|nắng chiều/.test(txt);
      },
    },
    {
      key: "space:tinh-tai",
      kind: "space",
      title: "Góc Riêng & Nội Thất",
      shortLabel: "Trong nhà",
      poeticSubtitle: "Không gian làm việc, căn phòng quen và góc bàn tĩnh lặng.",
      matcher: (p) => {
        const txt = `${p.locationLabel ?? ""} ${p.context} ${p.caption}`.toLowerCase();
        return /nhà|phòng|bàn|cửa sổ|công việc|nội thất|đèn/.test(txt);
      },
    },
  ];

  const uniquePlaces = new Map<string, string>();
  for (const post of posts) {
    const loc = post.locationLabel?.trim();
    if (!loc) continue;
    const norm = loc.toLowerCase();
    if (!uniquePlaces.has(norm)) {
      uniquePlaces.set(norm, loc);
    }
  }

  const exactMenus: LocationMenuMeta[] = Array.from(uniquePlaces.entries()).map(
    ([norm, label]) => ({
      key: `exact:${label}`,
      kind: "exact",
      title: label,
      shortLabel: label,
      poeticSubtitle: `Tất cả khoảnh khắc đã được ghi dấu tại ${label}.`,
      matcher: (p) => (p.locationLabel?.trim().toLowerCase() ?? "") === norm,
    })
  );

  return [...spaceMenus.filter((m) => posts.some(m.matcher)), ...exactMenus];
}

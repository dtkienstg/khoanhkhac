import { MomentPost, SiteContent } from "../types";

const assetPath = (relativePath: string) =>
  `${import.meta.env.BASE_URL}${relativePath.replace(/^\/+/, "")}`;

export const HERO_IMAGE_URL = assetPath(
  "src/assets/images/hero_lumina_gallery_1797516420419.jpg"
);

export const DEFAULT_SITE_CONTENT: SiteContent = {
  brandName: "Lumina",
  utilityBarText: "Nhật ký Khoảnh khắc & Phân tích Thị giác",
  heroImageUrl: HERO_IMAGE_URL,
  heroKicker: "Lưu trữ khoảnh khắc · Đồng bộ Firebase & Gemini AI",
  heroTitle: "Lưu giữ từng lát cắt ánh sáng và cảm xúc đời thường",
  heroDescription:
    "Không gian trưng bày khoảnh khắc đời thường theo ngôn ngữ kiến trúc đá tự nhiên. Khách ghé thăm tự do chiêm ngưỡng; chỉ quản trị viên mới có quyền đăng tải và biên tập.",
  heroSecondaryCta: "Xem nhật ký",
  marqueeItems: [
    "Lumina Nhật ký Hình ảnh",
    "Ánh sáng & Sắc độ Tự nhiên",
    "Lưu trữ Đám mây Firebase",
    "Gợi ý Lời bình Gemini Vision",
  ],
  feedKicker: "Nhật ký đồng bộ trực tiếp · Firestore",
  feedTitle: "Khoảnh khắc đã ghi dấu",
  galleryKicker: "Lưu trữ tuyển chọn",
  galleryTitle: "Bộ sưu tập yêu thích",
  statsKicker: "Tổng quan nhật ký",
  statsTitle: "Nhịp điệu cảm xúc & Dấu ấn thị giác",
  footerTagline: "Nhật ký Khoảnh khắc & AI Caption",
  footerNote: "Lưu trữ ảnh Firebase Storage · Đồng bộ thời gian thực Firestore",
};

export const SAMPLE_POSTS: MomentPost[] = [
  {
    id: "sample-ca-phe-sang",
    imageUrl: assetPath("src/assets/images/sample_ca_phe_sang_1797516421117.jpg"),
    caption:
      "Buổi sáng Sài Gòn bắt đầu chậm rãi bên ly cà phê sữa đá, nơi nắng sớm len qua kẽ lá chạm khẽ lên mặt đá thô mộc.",
    hashtags: ["#caphesang", "#saigon", "#nangsom", "#doithuong"],
    style: "Thơ mộng",
    context: "Cà phê",
    createdAt: "2026-12-16T07:45:00.000Z",
    locationLabel: "Quận 1, TP. Hồ Chí Minh",
    likes: 28,
    isLiked: false,
    isSaved: true,
    comments: [
      {
        id: "cmt-1",
        author: "Minh Anh",
        content: "Nhìn lớp sữa đặc quyện dưới đáy ly mà thấy bình yên hẳn.",
        createdAt: "2026-12-16T08:15:00.000Z",
      },
    ],
    visualAnalysis: {
      brightness: 62,
      brightnessLabel: "Sáng dịu",
      tone: "Tông ấm",
      dominantColors: ["#8A6B49", "#D7C9B4", "#3E342A"],
      visualNote: "Ánh nắng xiên buổi sáng tạo tương phản mềm giữa chất đá thô và thủy tinh.",
    },
  },
  {
    id: "sample-hoang-hon-song",
    imageUrl: assetPath("src/assets/images/sample_hoang_hon_song_1797516420027.jpg"),
    caption:
      "Mặt sông cuối ngày dát một lớp đồng ấm, để lại mọi vội vã phía sau bậc đá ven bờ.",
    hashtags: ["#hoanghon", "#vensong", "#giovang", "#binhyen"],
    style: "Tối giản",
    context: "Hoàng hôn",
    createdAt: "2026-12-15T17:38:00.000Z",
    locationLabel: "Bến bờ sông chiều",
    likes: 42,
    isLiked: true,
    isSaved: true,
    comments: [
      {
        id: "cmt-2",
        author: "Hoàng Nam",
        content: "Màu nắng hổ phách trên mặt nước đẹp như tranh lụa.",
        createdAt: "2026-12-15T18:10:00.000Z",
      },
    ],
    visualAnalysis: {
      brightness: 68,
      brightnessLabel: "Sáng dịu",
      tone: "Tông ấm",
      dominantColors: ["#C89B6E", "#756352", "#E6D2B5"],
      visualNote: "Sắc hổ phách lan tỏa đều trên mặt nước tạo chiều sâu êm ả.",
    },
  },
  {
    id: "sample-goc-lam-viec",
    imageUrl: assetPath("src/assets/images/sample_goc_lam_viec_1797516422321.jpg"),
    caption:
      "Khi phố lên đèn cũng là lúc góc bàn gỗ trở về với sự tĩnh tại: một ngọn đèn đồng, trang sổ mở và tách trà ô long còn ấm.",
    hashtags: ["#goclamviec", "#buoitoi", "#toigian", "#nhatky"],
    style: "Tích cực",
    context: "Công việc",
    createdAt: "2026-12-14T20:15:00.000Z",
    locationLabel: "Phòng làm việc tại nhà",
    likes: 35,
    isLiked: false,
    isSaved: false,
    comments: [],
    visualAnalysis: {
      brightness: 41,
      brightnessLabel: "Trầm ấm",
      tone: "Tông ấm",
      dominantColors: ["#8A6B49", "#242A32", "#C6A47E"],
      visualNote: "Ánh đèn vàng hội tụ trên mặt gỗ sồi đối lập nhẹ với sắc xanh chạng vạng ngoài khung cửa.",
    },
  },
  {
    id: "sample-pho-nong",
    imageUrl: assetPath("src/assets/images/sample_pho_nong_1797516421676.jpg"),
    caption:
      "Sáng se lạnh không gì thắng nổi một tô phở nghi ngút khói — thứ hạnh phúc giản dị mà người Việt nào cũng thuộc lòng.",
    hashtags: ["#phonong", "#amthucviet", "#sangnayangi", "#huongvi"],
    style: "Hài hước",
    context: "Ẩm thực",
    createdAt: "2026-12-13T07:10:00.000Z",
    locationLabel: "Phố cổ buổi sớm",
    likes: 51,
    isLiked: false,
    isSaved: true,
    comments: [
      {
        id: "cmt-3",
        author: "Thảo Vy",
        content: "Nhìn làn khói bốc lên mà nghe mùi quế hồi thoang thoảng luôn!",
        createdAt: "2026-12-13T08:02:00.000Z",
      },
    ],
    visualAnalysis: {
      brightness: 58,
      brightnessLabel: "Trung tính",
      tone: "Tông ấm",
      dominantColors: ["#8D7966", "#5E714B", "#D8CFC2"],
      visualNote: "Ánh sáng tự nhiên bên cửa sổ làm nổi bật sắc xanh rau thơm và gốm sứ mộc.",
    },
  },
];

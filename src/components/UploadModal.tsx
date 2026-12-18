import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Upload,
  Camera,
  RefreshCw,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
  Plus,
  Trash2,
  Star,
  Music2,
} from "lucide-react";
import {
  CaptionStyle,
  ContextCategory,
  DetectedContext,
  GeoCoordinates,
  MomentPost,
  TimeOfDayKey,
  VisualAnalysis,
} from "../types";
import { getTimeOfDayMeta } from "../utils/momentMenus";
import {
  analyzeMultipleImageVisuals,
  compressImageToJpeg,
} from "../utils/imageProcessor";
import {
  createMomentInFirestore,
  resolveMomentMediaForSave,
} from "../services/momentService";
import { LocationAndTimeFields } from "./LocationAndTimeFields";
import { AiRewriteBar } from "./AiRewriteBar";

interface UploadModalProps {
  isOpen: boolean;
  isAdmin: boolean;
  getAuthToken: () => Promise<string | null>;
  firebaseUid: string | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onLocalPublished: (post: MomentPost) => void;
  onPublished: () => void;
}

interface UploadedPhotoDraft {
  id: string;
  dataUrl: string;
  width: number;
  height: number;
  sizeKB: number;
}

const MAX_PHOTOS = 8;
const STYLES: CaptionStyle[] = ["Thơ mộng", "Hài hước", "Tối giản", "Tích cực"];
const CONTEXTS: ContextCategory[] = [
  "Tự động",
  "Cà phê",
  "Hoàng hôn",
  "Ẩm thực",
  "Công việc",
  "Dạo phố",
  "Đời thường",
];

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  isAdmin,
  getAuthToken,
  firebaseUid,
  onClose,
  onOpenAuth,
  onLocalPublished,
  onPublished,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [photos, setPhotos] = useState<UploadedPhotoDraft[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [visualAnalysis, setVisualAnalysis] = useState<VisualAnalysis | null>(
    null
  );

  const [selectedStyle, setSelectedStyle] = useState<CaptionStyle>("Thơ mộng");
  const [selectedContext, setSelectedContext] =
    useState<ContextCategory>("Tự động");
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<
    "auto" | TimeOfDayKey
  >("auto");
  const [capturedAtIso, setCapturedAtIso] = useState<string>(() =>
    new Date().toISOString()
  );
  const [detectedContext, setDetectedContext] =
    useState<DetectedContext>("Đời thường");

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] =
    useState<number>(0);
  const [captionText, setCaptionText] = useState<string>("");
  const [hashtagsText, setHashtagsText] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState<string>("");
  const [coordinates, setCoordinates] = useState<GeoCoordinates | undefined>(
    undefined
  );

  const [aiSuggestedLocation, setAiSuggestedLocation] = useState<string>("");
  const [aiPhotoStory, setAiPhotoStory] = useState<string>("");
  const [aiSoundtrackMood, setAiSoundtrackMood] = useState<string>("");
  const [aiDetectedTime, setAiDetectedTime] = useState<TimeOfDayKey | null>(
    null
  );

  const [isCompressing, setIsCompressing] = useState(false);
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [variationSeed, setVariationSeed] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  const resetForm = () => {
    setPhotos([]);
    setActivePhotoIndex(0);
    setVisualAnalysis(null);
    setSuggestions([]);
    setSelectedSuggestionIndex(0);
    setCaptionText("");
    setHashtagsText("");
    setLocationLabel("");
    setCoordinates(undefined);
    setAiSuggestedLocation("");
    setAiPhotoStory("");
    setAiSoundtrackMood("");
    setAiDetectedTime(null);
    setErrorMessage("");
    setVariationSeed(0);
    setSelectedStyle("Thơ mộng");
    setSelectedContext("Tự động");
    setSelectedTimeOfDay("auto");
    setCapturedAtIso(new Date().toISOString());
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const buildStaticFallbackSuggestions = (
    style: CaptionStyle,
    context: ContextCategory,
    count = 1
  ) => {
    const ctx = context === "Tự động" ? "Đời thường" : context;
    const seriesNoun = count > 1 ? `bộ ${count} khung hình` : "khoảnh khắc";
    const byStyle: Record<CaptionStyle, string[]> = {
      "Thơ mộng": [
        `Một lát cắt dịu dàng của ${ctx.toLowerCase()}, nơi ánh sáng dừng lại qua ${seriesNoun} để giữ trọn cảm xúc.`,
        "Giữa nhịp sống vội vàng, những khung hình tĩnh lặng này như một nốt trầm đáng nhớ.",
        "Lưu lại chút sắc màu của hôm nay trước khi nắng khẽ nghiêng về cuối phố.",
      ],
      "Hài hước": [
        `Chụp vội ${seriesNoun} ${ctx.toLowerCase()} mà góc nào cũng tình cờ có tâm đến lạ.`,
        "Không phải nhiếp ảnh gia chuyên nghiệp, chỉ là thấy đẹp thì giơ máy lên lưu lại thôi.",
        "Lưu trữ làm bằng chứng cho một ngày trôi qua rất bình yên.",
      ],
      "Tối giản": [
        `${ctx} · ${count > 1 ? `${count} khung hình lặng.` : "Một khoảnh khắc lặng."}`,
        "Ánh sáng, đường nét và sự bình yên vừa đủ.",
        "Ghi chú ngắn cho một ngày nhẹ nhàng.",
      ],
      "Tích cực": [
        `Năng lượng dịu dàng từ góc nhỏ ${ctx.toLowerCase()} — mỗi khung hình đều đáng trân trọng.`,
        "Bắt gặp sắc nắng ấm áp để nhắc mình sống chậm và mỉm cười nhiều hơn.",
        "Giữ lại bộ ảnh nhỏ này như một lời hẹn cho những ngày rực rỡ phía trước.",
      ],
    };
    setSuggestions(byStyle[style]);
    setSelectedSuggestionIndex(0);
    setCaptionText(byStyle[style][0]);
    setHashtagsText("#lumina #nhatkykhoanhkhac #doithuong");
    setDetectedContext(ctx);
  };

  const requestGeminiCaptions = async (
    imgUrls: string[],
    style: CaptionStyle,
    context: ContextCategory,
    seed: number
  ) => {
    if (imgUrls.length === 0) return;

    const token = await getAuthToken();
    if (!token) {
      buildStaticFallbackSuggestions(style, context, imgUrls.length);
      return;
    }

    setIsAnalyzingAI(true);
    setErrorMessage("");

    try {
      const response = await fetch("/api/analyze-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imagesBase64: imgUrls.slice(0, 6),
          mimeType: "image/jpeg",
          style,
          context,
          locationHint: locationLabel.trim() || undefined,
          variationSeed: seed,
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        buildStaticFallbackSuggestions(style, context, imgUrls.length);
        return;
      }

      const payload = (await response.json()) as {
        captions?: string[];
        hashtags?: string[];
        detectedContext?: DetectedContext;
        detectedTimeOfDay?: TimeOfDayKey;
        suggestedLocation?: string;
        photoStory?: string;
        soundtrackMood?: string;
        visualNote?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Không thể kết nối máy chủ AI.");
      }

      const nextCaptions = payload.captions ?? [];
      if (nextCaptions.length === 0) {
        throw new Error("Gemini không trả về gợi ý nào cho bộ ảnh này.");
      }

      setSuggestions(nextCaptions);
      setSelectedSuggestionIndex(0);
      setCaptionText(nextCaptions[0]);
      setHashtagsText((payload.hashtags ?? []).join(" "));

      if (payload.detectedContext) {
        setDetectedContext(payload.detectedContext);
      }

      if (payload.detectedTimeOfDay) {
        setAiDetectedTime(payload.detectedTimeOfDay);
      }
      if (payload.suggestedLocation) {
        setAiSuggestedLocation(payload.suggestedLocation);
      }
      if (payload.photoStory) {
        setAiPhotoStory(payload.photoStory);
      }
      if (payload.soundtrackMood) {
        setAiSoundtrackMood(payload.soundtrackMood);
      }

      if (payload.visualNote) {
        setVisualAnalysis((prev) =>
          prev ? { ...prev, visualNote: payload.visualNote } : prev
        );
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi phân tích ảnh.";
      setErrorMessage(msg);
      buildStaticFallbackSuggestions(style, context, imgUrls.length);
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const processSelectedFiles = async (fileList: FileList | File[]) => {
    const incomingFiles = Array.from(fileList).filter((f) =>
      f.type.startsWith("image/")
    );
    if (incomingFiles.length === 0) {
      setErrorMessage(
        "Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP, HEIC)."
      );
      return;
    }

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setErrorMessage(`Mỗi khoảnh khắc hỗ trợ tối đa ${MAX_PHOTOS} ảnh.`);
      return;
    }

    const toProcess = incomingFiles.slice(0, remainingSlots);
    setErrorMessage("");
    setIsCompressing(true);

    try {
      const newDrafts: UploadedPhotoDraft[] = [];
      for (const file of toProcess) {
        const compressed = await compressImageToJpeg(file, 1200, 0.8);
        newDrafts.push({
          id: `ph_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl: compressed.dataUrl,
          width: compressed.width,
          height: compressed.height,
          sizeKB: compressed.sizeKB,
        });
      }

      const combined = [...photos, ...newDrafts];
      setPhotos(combined);
      setActivePhotoIndex(photos.length > 0 ? photos.length : 0);

      const allUrls = combined.map((p) => p.dataUrl);
      const visuals = await analyzeMultipleImageVisuals(allUrls);
      setVisualAnalysis(visuals);
      setIsCompressing(false);

      await requestGeminiCaptions(
        allUrls,
        selectedStyle,
        selectedContext,
        variationSeed
      );
    } catch (err: unknown) {
      setIsCompressing(false);
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể xử lý các tệp ảnh này."
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processSelectedFiles(e.target.files);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processSelectedFiles(e.dataTransfer.files);
    }
  };

  const handleRemovePhoto = async (index: number) => {
    const nextPhotos = photos.filter((_, i) => i !== index);
    setPhotos(nextPhotos);
    if (nextPhotos.length === 0) {
      setActivePhotoIndex(0);
      setVisualAnalysis(null);
      setSuggestions([]);
      setCaptionText("");
      return;
    }
    setActivePhotoIndex((curr) =>
      Math.max(0, Math.min(curr, nextPhotos.length - 1))
    );
    const visuals = await analyzeMultipleImageVisuals(
      nextPhotos.map((p) => p.dataUrl)
    );
    setVisualAnalysis((prev) => ({
      ...visuals,
      visualNote: prev?.visualNote,
    }));
  };

  const handleSetAsCover = (index: number) => {
    if (index <= 0 || index >= photos.length) return;
    const picked = photos[index];
    const reordered = [picked, ...photos.filter((_, i) => i !== index)];
    setPhotos(reordered);
    setActivePhotoIndex(0);
  };

  const handleRegenerate = () => {
    if (photos.length === 0 || isAnalyzingAI) return;
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    requestGeminiCaptions(
      photos.map((p) => p.dataUrl),
      selectedStyle,
      selectedContext,
      nextSeed
    );
  };

  const handleStyleChange = (style: CaptionStyle) => {
    setSelectedStyle(style);
    if (photos.length > 0) {
      const nextSeed = variationSeed + 1;
      setVariationSeed(nextSeed);
      requestGeminiCaptions(
        photos.map((p) => p.dataUrl),
        style,
        selectedContext,
        nextSeed
      );
    }
  };

  const handleContextChange = (context: ContextCategory) => {
    setSelectedContext(context);
    if (photos.length > 0) {
      const nextSeed = variationSeed + 1;
      setVariationSeed(nextSeed);
      requestGeminiCaptions(
        photos.map((p) => p.dataUrl),
        selectedStyle,
        context,
        nextSeed
      );
    }
  };

  const parseHashtags = (raw: string): string[] => {
    const tokens = raw
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith("#") ? t : `#${t}`));
    return Array.from(new Set(tokens)).slice(0, 10);
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (photos.length === 0 || !visualAnalysis) return;

    if (!isAdmin) {
      onOpenAuth();
      setErrorMessage("Vui lòng đăng nhập tài khoản quản trị để đăng ảnh.");
      return;
    }

    setIsPublishing(true);
    setErrorMessage("");

    const momentId = `moment_${Date.now()}`;
    const finalCaption =
      captionText.trim() ||
      "Một khoảnh khắc lặng lẽ được giữ lại trong ánh sáng.";
    const finalContext: DetectedContext =
      selectedContext === "Tự động" ? detectedContext : selectedContext;
    const nowIso = new Date().toISOString();

    try {
      if (firebaseUid) {
        const mediaResult = await resolveMomentMediaForSave(
          photos.map((p) => ({ src: p.dataUrl })),
          momentId,
          firebaseUid
        );

        await createMomentInFirestore({
          id: momentId,
          imageUrl: mediaResult.imageUrl,
          imageUrls: mediaResult.imageUrls,
          storagePath: mediaResult.storagePath,
          storagePaths: mediaResult.storagePaths,
          caption: finalCaption,
          hashtags: parseHashtags(hashtagsText),
          style: selectedStyle,
          context: finalContext,
          timeOfDay: selectedTimeOfDay === "auto" ? undefined : selectedTimeOfDay,
          capturedAt: capturedAtIso,
          locationLabel: locationLabel.trim() || undefined,
          coordinates,
          visualAnalysis,
          authorUid: firebaseUid,
        });
      } else {
        const localUrls = photos.map((p) => p.dataUrl);
        onLocalPublished({
          id: momentId,
          imageUrl: localUrls[0],
          imageUrls: localUrls,
          caption: finalCaption,
          hashtags: parseHashtags(hashtagsText),
          style: selectedStyle,
          context: finalContext,
          timeOfDay: selectedTimeOfDay === "auto" ? undefined : selectedTimeOfDay,
          capturedAt: capturedAtIso,
          createdAt: nowIso,
          updatedAt: nowIso,
          locationLabel: locationLabel.trim() || undefined,
          coordinates,
          likes: 0,
          isLiked: false,
          isSaved: false,
          isPublished: true,
          comments: [],
          visualAnalysis,
          isLocalOnly: true,
        });
      }

      resetForm();
      onPublished();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Không thể lưu khoảnh khắc mới lúc này.";
      setErrorMessage(msg);
    } finally {
      setIsPublishing(false);
    }
  };

  if (!isOpen) return null;

  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const totalSizeKB = photos.reduce((sum, p) => sum + p.sizeKB, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1B19]/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-4xl max-h-[92dvh] sm:max-h-[94vh] bg-white border border-[#E2DDD5] rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1 bg-[#E2DDD5] rounded-full mx-auto mt-2.5 shrink-0" />
        {/* Modal Header */}
        <div className="px-4 sm:px-7 py-3 sm:py-4 border-b border-[#E2DDD5] flex items-center justify-between gap-4 shrink-0 bg-[#FAF9F6]">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275]">
              Phòng tối Lumina · Đa ảnh &amp; Gemini Vision
            </p>
            <h2
              id="upload-modal-title"
              className="font-serif text-[23px] sm:text-[30px] font-normal text-[#1C1B19] leading-tight"
            >
              Ghi lại khoảnh khắc mới
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng cửa sổ đăng ảnh"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <form
          id="upload-moment-form"
          onSubmit={handlePublishSubmit}
          className="flex-1 overflow-y-auto p-4 sm:p-7 space-y-5 sm:space-y-6"
        >
          {/* Hidden inputs for multi-select gallery & mobile camera */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Step 1: Upload / Dropzone or Multi-photo Preview */}
          {photos.length === 0 ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border border-dashed p-7 sm:p-12 text-center transition-colors ${
                isDragging
                  ? "border-[#8A6B49] bg-[#F5F3EF]"
                  : "border-[#C9C2B8] bg-[#FAF9F6]"
              }`}
            >
              {isCompressing ? (
                <div className="py-6 flex flex-col items-center gap-3 text-[#8C8275]">
                  <Loader2 className="w-7 h-7 animate-spin text-[#8A6B49]" />
                  <p className="text-[13px] text-[#1C1B19]">
                    Đang tối ưu kích thước bộ ảnh (tối đa 1200px · JPEG 0.8)...
                  </p>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 mx-auto mb-3 text-[#8A6B49] stroke-[1.5]" />
                  <h3 className="font-serif text-[24px] text-[#1C1B19] mb-2">
                    Kéo thả một hoặc nhiều bức ảnh vào đây
                  </h3>
                  <p className="text-[13px] text-[#8C8275] max-w-md mx-auto mb-6 leading-relaxed">
                    Hỗ trợ chọn tối đa {MAX_PHOTOS} ảnh cùng lúc. Gemini Vision sẽ quan sát toàn bộ
                    chuỗi khung hình để gợi ý caption tiếng Việt liên kết mượt mà.
                  </p>

                  <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center justify-center gap-2.5 sm:gap-3 max-w-sm sm:max-w-none mx-auto">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[48px] sm:min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Chọn nhiều ảnh</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[48px] sm:min-h-[44px] px-6 border border-[#E2DDD5] bg-white hover:border-[#1C1B19] text-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Chụp ảnh ngay</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Multi-Photo Preview + Thumbnails + Visual Analysis */}
              <div className="lg:col-span-5 border border-[#E2DDD5] bg-white">
                <div className="aspect-[4/3] bg-[#ECE8E0] overflow-hidden relative">
                  {activePhoto && (
                    <img
                      src={activePhoto.dataUrl}
                      alt={`Xem trước ảnh ${activePhotoIndex + 1}`}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-3 left-3 bg-[#1C1B19]/80 text-white px-2.5 py-1 text-[10px] tracking-[0.16em] uppercase tabular-nums">
                    {activePhotoIndex === 0 ? "Ảnh bìa" : `Khung ${activePhotoIndex + 1}`} ·{" "}
                    {activePhotoIndex + 1}/{photos.length}
                  </div>
                </div>

                {/* Thumbnail strip & quick actions */}
                <div className="p-3 border-t border-[#E2DDD5] bg-[#FAF9F6] space-y-2.5">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {photos.map((item, idx) => {
                      const isActive = idx === activePhotoIndex;
                      return (
                        <div
                          key={item.id}
                          className={`relative shrink-0 w-16 h-12 border overflow-hidden transition-all ${
                            isActive
                              ? "border-[#8A6B49] ring-1 ring-[#8A6B49]"
                              : "border-[#E2DDD5] opacity-80 hover:opacity-100"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setActivePhotoIndex(idx)}
                            className="w-full h-full cursor-pointer block"
                            aria-label={`Chọn xem ảnh ${idx + 1}`}
                          >
                            <img
                              src={item.dataUrl}
                              alt={`Thu nhỏ ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>

                          {idx === 0 && (
                            <span
                              title="Ảnh bìa"
                              className="absolute bottom-0.5 left-0.5 bg-[#8A6B49] text-white p-0.5"
                            >
                              <Star className="w-2.5 h-2.5 fill-white" />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            aria-label={`Xóa ảnh ${idx + 1}`}
                            className="absolute top-0 right-0 w-7 h-7 bg-[#1C1B19]/80 hover:bg-[#8B2E2E] text-white flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {photos.length < MAX_PHOTOS && (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isCompressing}
                        className="shrink-0 w-16 h-12 border border-dashed border-[#8A6B49] bg-white hover:bg-[#F5F3EF] text-[#8A6B49] flex flex-col items-center justify-center gap-0.5 text-[9px] tracking-[0.1em] uppercase cursor-pointer"
                      >
                        {isCompressing ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Thêm</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8C8275] tabular-nums">
                    <span>
                      {photos.length} ảnh · {totalSizeKB} KB
                    </span>
                    <div className="flex items-center gap-3">
                      {activePhotoIndex > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSetAsCover(activePhotoIndex)}
                          className="text-[#8A6B49] hover:text-[#1C1B19] uppercase tracking-[0.1em] font-medium cursor-pointer"
                        >
                          Đặt làm bìa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="text-[#1C1B19] hover:text-[#8A6B49] uppercase tracking-[0.1em] font-medium cursor-pointer sm:hidden"
                      >
                        + Chụp
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Style, Context, AI Suggestions & Editor */}
              <div className="lg:col-span-7 space-y-5">
                {/* Style Selector */}
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-2">
                    Phong cách caption
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {STYLES.map((style) => {
                      const active = selectedStyle === style;
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => handleStyleChange(style)}
                          disabled={isAnalyzingAI}
                          className={`min-h-[44px] px-3 text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                              : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                          }`}
                        >
                          {style}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Context Selector */}
                <div>
                  <label className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-2">
                    Ngữ cảnh / Hoạt động
                  </label>
                  <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {CONTEXTS.map((ctx) => {
                      const active = selectedContext === ctx;
                      return (
                        <button
                          key={ctx}
                          type="button"
                          onClick={() => handleContextChange(ctx)}
                          disabled={isAnalyzingAI}
                          className={`min-h-[42px] px-3.5 text-[12px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-[#8A6B49] border-[#8A6B49] text-white"
                              : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                          }`}
                        >
                          {ctx}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Caption Suggestions */}
                <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#8A6B49]" />
                      <span className="text-[11px] font-medium tracking-[0.14em] uppercase text-[#1C1B19]">
                        3 gợi ý từ Gemini Vision ({Math.min(photos.length, 6)} ảnh)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleRegenerate}
                      disabled={isAnalyzingAI}
                      className="min-h-[40px] px-3 border border-[#E2DDD5] bg-white hover:border-[#1C1B19] disabled:opacity-50 text-[11px] tracking-[0.12em] uppercase text-[#1C1B19] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          isAnalyzingAI ? "animate-spin" : ""
                        }`}
                      />
                      <span>Tạo lại</span>
                    </button>
                  </div>

                  {isAnalyzingAI && (
                    <div className="py-6 flex items-center justify-center gap-2.5 text-[13px] text-[#8C8275]">
                      <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
                      <span>
                        Gemini đang quan sát {photos.length} ảnh và viết caption tiếng Việt...
                      </span>
                    </div>
                  )}

                  {!isAnalyzingAI && errorMessage && (
                    <div className="border border-[#8B2E2E]/40 bg-white p-3.5 flex items-start gap-2.5 text-[13px] text-[#8B2E2E]">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="space-y-2">
                        <p>{errorMessage}</p>
                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="text-[11px] font-medium tracking-[0.14em] uppercase underline cursor-pointer"
                        >
                          Thử phân tích lại
                        </button>
                      </div>
                    </div>
                  )}

                  {!isAnalyzingAI && suggestions.length > 0 && (
                    <div className="space-y-2">
                      {suggestions.map((text, index) => {
                        const isPicked = selectedSuggestionIndex === index;
                        return (
                          <button
                            key={`${index}-${text.slice(0, 12)}`}
                            type="button"
                            onClick={() => {
                              setSelectedSuggestionIndex(index);
                              setCaptionText(text);
                            }}
                            className={`w-full text-left p-3.5 border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                              isPicked
                                ? "border-[#8A6B49] bg-white"
                                : "border-[#E2DDD5] bg-white/60 hover:border-[#8C8275]"
                            }`}
                          >
                            <span className="font-serif text-[18px] leading-snug text-[#1C1B19]">
                              {text}
                            </span>
                            {isPicked && (
                              <Check className="w-4 h-4 text-[#8A6B49] shrink-0 mt-1" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Rich Gemini Vision Insights (Photo Story, Soundtrack, Time-of-day detection) */}
                  {!isAnalyzingAI &&
                    (aiPhotoStory || aiSoundtrackMood || aiDetectedTime) && (
                      <div className="pt-3 border-t border-[#E2DDD5] space-y-2 text-[12px] text-[#8C8275]">
                        {aiPhotoStory && (
                          <div className="bg-white border border-[#E2DDD5] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <p className="text-[#1C1B19]/90 leading-relaxed">
                              <strong className="text-[10px] tracking-[0.14em] uppercase text-[#8A6B49] mr-2">
                                Tản văn AI:
                              </strong>
                              {aiPhotoStory}
                            </p>
                            <button
                              type="button"
                              onClick={() => setCaptionText(aiPhotoStory)}
                              className="min-h-[34px] px-2.5 border border-[#E2DDD5] hover:border-[#8A6B49] text-[10px] tracking-[0.12em] uppercase text-[#1C1B19] shrink-0 cursor-pointer"
                            >
                              Dùng làm caption
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {aiSoundtrackMood && (
                            <span className="inline-flex items-center gap-1.5 text-[#8C8275]">
                              <Music2 className="w-3.5 h-3.5 text-[#8A6B49]" />
                              <span>Âm thanh gợi ý: {aiSoundtrackMood}</span>
                            </span>
                          )}
                          {aiDetectedTime && (
                            <button
                              type="button"
                              onClick={() => setSelectedTimeOfDay(aiDetectedTime)}
                              className="text-[11px] text-[#8A6B49] hover:text-[#1C1B19] underline underline-offset-4 cursor-pointer"
                            >
                              AI nhận diện: {getTimeOfDayMeta(aiDetectedTime).shortLabel} (Chạm để áp dụng)
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                </div>

                {/* Editable Caption & AI Rewrite Toolbar */}
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="caption-editor"
                      className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                    >
                      Chỉnh sửa lời bình (Caption)
                    </label>
                    <textarea
                      id="caption-editor"
                      rows={3}
                      value={captionText}
                      onChange={(e) => setCaptionText(e.target.value)}
                      placeholder="Nhập hoặc chỉnh sửa lời bình cho khoảnh khắc..."
                      className="w-full p-3.5 border border-[#E2DDD5] bg-white font-serif text-[19px] leading-relaxed text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                    />
                  </div>

                  <AiRewriteBar
                    caption={captionText}
                    context={
                      selectedContext === "Tự động"
                        ? detectedContext
                        : selectedContext
                    }
                    locationLabel={locationLabel}
                    getAuthToken={getAuthToken}
                    onApplyRewrite={(nextCap, extraTags) => {
                      setCaptionText(nextCap);
                      if (extraTags.length > 0) {
                        const existing = parseHashtags(hashtagsText);
                        const merged = Array.from(
                          new Set([...existing, ...extraTags])
                        ).slice(0, 8);
                        setHashtagsText(merged.join(" "));
                      }
                    }}
                    onError={(msg) => setErrorMessage(msg)}
                  />

                  <div>
                    <label
                      htmlFor="hashtags-editor"
                      className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                    >
                      Hashtag (cách nhau bằng dấu cách)
                    </label>
                    <input
                      id="hashtags-editor"
                      type="text"
                      value={hashtagsText}
                      onChange={(e) => setHashtagsText(e.target.value)}
                      placeholder="#caphesang #nangsom #lumina"
                      className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                    />
                  </div>

                  {/* Quick Time Presets + GPS/Manual Location & Coordinates */}
                  <LocationAndTimeFields
                    capturedAtIso={capturedAtIso}
                    onChangeCapturedAtIso={setCapturedAtIso}
                    timeOfDay={selectedTimeOfDay}
                    onChangeTimeOfDay={setSelectedTimeOfDay}
                    allowAutoTimeOfDay
                    locationLabel={locationLabel}
                    onChangeLocationLabel={setLocationLabel}
                    coordinates={coordinates}
                    onChangeCoordinates={setCoordinates}
                    aiSuggestedLocation={aiSuggestedLocation}
                  />
                </div>
              </div>
            </div>
          )}

          {errorMessage && photos.length === 0 && (
            <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3.5 flex items-center gap-2.5 text-[13px] text-[#8B2E2E]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </form>

        {/* Pinned Thumb-Zone Footer Submit Bar */}
        <div className="shrink-0 px-4 sm:px-7 py-3 sm:py-4 border-t border-[#E2DDD5] bg-[#FAF9F6] pb-safe flex items-center justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-5 sm:px-6 border border-[#E2DDD5] bg-white text-[#1C1B19] hover:border-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="upload-moment-form"
            disabled={photos.length === 0 || isCompressing || isPublishing}
            className="flex-1 sm:flex-none min-h-[44px] px-6 sm:px-7 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95"
          >
            {isPublishing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {isPublishing
                ? "Đang tải lên..."
                : photos.length > 1
                  ? `Đăng ${photos.length} ảnh`
                  : "Đăng khoảnh khắc"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

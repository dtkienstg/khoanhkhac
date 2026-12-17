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
} from "lucide-react";
import {
  CaptionStyle,
  ContextCategory,
  DetectedContext,
  VisualAnalysis,
} from "../types";
import { analyzeImageVisuals, compressImageToJpeg } from "../utils/imageProcessor";
import {
  createMomentInFirestore,
  uploadMomentImageToStorage,
} from "../services/momentService";
import { VisualAnalysisStrip } from "./VisualAnalysisStrip";

interface UploadModalProps {
  isOpen: boolean;
  getAuthToken: () => Promise<string | null>;
  firebaseUid: string | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onPublished: () => void;
}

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
  getAuthToken,
  firebaseUid,
  onClose,
  onOpenAuth,
  onPublished,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [imageDataUrl, setImageDataUrl] = useState<string>("");
  const [imageInfo, setImageInfo] = useState<{
    width: number;
    height: number;
    sizeKB: number;
  } | null>(null);
  const [visualAnalysis, setVisualAnalysis] = useState<VisualAnalysis | null>(
    null
  );

  const [selectedStyle, setSelectedStyle] = useState<CaptionStyle>("Thơ mộng");
  const [selectedContext, setSelectedContext] =
    useState<ContextCategory>("Tự động");
  const [detectedContext, setDetectedContext] =
    useState<DetectedContext>("Đời thường");

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] =
    useState<number>(0);
  const [captionText, setCaptionText] = useState<string>("");
  const [hashtagsText, setHashtagsText] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState<string>("");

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
    setImageDataUrl("");
    setImageInfo(null);
    setVisualAnalysis(null);
    setSuggestions([]);
    setSelectedSuggestionIndex(0);
    setCaptionText("");
    setHashtagsText("");
    setLocationLabel("");
    setErrorMessage("");
    setVariationSeed(0);
    setSelectedStyle("Thơ mộng");
    setSelectedContext("Tự động");
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const buildStaticFallbackSuggestions = (
    style: CaptionStyle,
    context: ContextCategory
  ) => {
    const ctx = context === "Tự động" ? "Đời thường" : context;
    const byStyle: Record<CaptionStyle, string[]> = {
      "Thơ mộng": [
        `Một lát cắt dịu dàng của ${ctx.toLowerCase()}, nơi ánh sáng dừng lại vừa đủ để giữ trọn cảm xúc.`,
        "Giữa nhịp sống vội vàng, khoảnh khắc tĩnh lặng này như một nốt trầm đáng nhớ.",
        "Lưu lại chút sắc màu của hôm nay trước khi nắng khẽ nghiêng về cuối phố.",
      ],
      "Hài hước": [
        `Chụp vội một tấm ${ctx.toLowerCase()} mà góc máy lại tình cờ có tâm đến lạ.`,
        "Không phải nhiếp ảnh gia chuyên nghiệp, chỉ là thấy đẹp thì giơ máy lên thôi.",
        "Lưu trữ làm bằng chứng cho một ngày trôi qua rất bình yên.",
      ],
      "Tối giản": [
        `${ctx} · Một khoảnh khắc lặng.`,
        "Ánh sáng, đường nét và sự bình yên vừa đủ.",
        "Ghi chú ngắn cho một ngày nhẹ nhàng.",
      ],
      "Tích cực": [
        `Năng lượng dịu dàng từ góc nhỏ ${ctx.toLowerCase()} — mỗi ngày đều có điều đáng trân trọng.`,
        "Bắt gặp một khung hình ấm áp để nhắc mình sống chậm và mỉm cười nhiều hơn.",
        "Giữ lại khoảnh khắc đẹp này như một lời hẹn cho những ngày rực rỡ phía trước.",
      ],
    };
    setSuggestions(byStyle[style]);
    setSelectedSuggestionIndex(0);
    setCaptionText(byStyle[style][0]);
    setHashtagsText("#lumina #nhatkykhoanhkhac #doithuong");
    setDetectedContext(ctx);
  };

  const requestGeminiCaptions = async (
    imgUrl: string,
    style: CaptionStyle,
    context: ContextCategory,
    seed: number
  ) => {
    const token = await getAuthToken();
    if (!token) {
      buildStaticFallbackSuggestions(style, context);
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
          imageBase64: imgUrl,
          mimeType: "image/jpeg",
          style,
          context,
          variationSeed: seed,
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        // Static hosting (e.g. GitHub Pages) has no Express AI endpoint
        buildStaticFallbackSuggestions(style, context);
        return;
      }

      const payload = (await response.json()) as {
        captions?: string[];
        hashtags?: string[];
        detectedContext?: DetectedContext;
        visualNote?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error || "Không thể kết nối máy chủ AI.");
      }

      const nextCaptions = payload.captions ?? [];
      if (nextCaptions.length === 0) {
        throw new Error("Gemini không trả về gợi ý nào cho ảnh này.");
      }

      setSuggestions(nextCaptions);
      setSelectedSuggestionIndex(0);
      setCaptionText(nextCaptions[0]);
      setHashtagsText((payload.hashtags ?? []).join(" "));

      if (payload.detectedContext) {
        setDetectedContext(payload.detectedContext);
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
      buildStaticFallbackSuggestions(style, context);
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const processSelectedFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setErrorMessage(
        "Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP, HEIC)."
      );
      return;
    }

    setErrorMessage("");
    setIsCompressing(true);

    try {
      const compressed = await compressImageToJpeg(file, 1200, 0.8);
      const visuals = await analyzeImageVisuals(compressed.dataUrl);

      setImageDataUrl(compressed.dataUrl);
      setImageInfo({
        width: compressed.width,
        height: compressed.height,
        sizeKB: compressed.sizeKB,
      });
      setVisualAnalysis(visuals);
      setIsCompressing(false);

      await requestGeminiCaptions(
        compressed.dataUrl,
        selectedStyle,
        selectedContext,
        0
      );
    } catch (err: unknown) {
      setIsCompressing(false);
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể xử lý tệp ảnh này."
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleRegenerate = () => {
    if (!imageDataUrl || isAnalyzingAI) return;
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    requestGeminiCaptions(imageDataUrl, selectedStyle, selectedContext, nextSeed);
  };

  const handleStyleChange = (style: CaptionStyle) => {
    setSelectedStyle(style);
    if (imageDataUrl) {
      const nextSeed = variationSeed + 1;
      setVariationSeed(nextSeed);
      requestGeminiCaptions(imageDataUrl, style, selectedContext, nextSeed);
    }
  };

  const handleContextChange = (context: ContextCategory) => {
    setSelectedContext(context);
    if (imageDataUrl) {
      const nextSeed = variationSeed + 1;
      setVariationSeed(nextSeed);
      requestGeminiCaptions(imageDataUrl, selectedStyle, context, nextSeed);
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
    if (!imageDataUrl || !visualAnalysis) return;

    if (!firebaseUid) {
      onOpenAuth();
      setErrorMessage(
        "Vui lòng xác thực tài khoản quản trị Firebase trong cửa sổ Đăng nhập để lưu bài viết đồng bộ đa thiết bị."
      );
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

    try {
      const { imageUrl, storagePath } = await uploadMomentImageToStorage(
        imageDataUrl,
        momentId,
        firebaseUid
      );

      await createMomentInFirestore({
        id: momentId,
        imageUrl,
        storagePath,
        caption: finalCaption,
        hashtags: parseHashtags(hashtagsText),
        style: selectedStyle,
        context: finalContext,
        locationLabel: locationLabel.trim() || undefined,
        visualAnalysis,
        authorUid: firebaseUid,
      });

      resetForm();
      onPublished();
      onClose();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Không thể tải ảnh lên Firebase Storage / Firestore.";
      setErrorMessage(msg);
    } finally {
      setIsPublishing(false);
    }
  };

  if (!isOpen) return null;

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
      <div className="lumina-modal-panel w-full max-w-4xl max-h-[94vh] bg-white border border-[#E2DDD5] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-[#E2DDD5] flex items-center justify-between gap-4 shrink-0 bg-[#FAF9F6]">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275]">
              Phòng tối Lumina · Firebase Storage &amp; Gemini Vision
            </p>
            <h2
              id="upload-modal-title"
              className="font-serif text-[26px] sm:text-[30px] font-normal text-[#1C1B19] leading-tight"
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
          onSubmit={handlePublishSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 pb-safe"
        >

          {/* Hidden inputs for gallery & camera */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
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

          {/* Step 1: Upload / Dropzone or Preview */}
          {!imageDataUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`border border-dashed p-8 sm:p-12 text-center transition-colors ${
                isDragging
                  ? "border-[#8A6B49] bg-[#F5F3EF]"
                  : "border-[#C9C2B8] bg-[#FAF9F6]"
              }`}
            >
              {isCompressing ? (
                <div className="py-6 flex flex-col items-center gap-3 text-[#8C8275]">
                  <Loader2 className="w-7 h-7 animate-spin text-[#8A6B49]" />
                  <p className="text-[13px] text-[#1C1B19]">
                    Đang tối ưu kích thước ảnh (tối đa 1200px · JPEG 0.8)...
                  </p>
                </div>
              ) : (
                <>
                  <Upload className="w-8 h-8 mx-auto mb-3 text-[#8A6B49] stroke-[1.5]" />
                  <h3 className="font-serif text-[24px] text-[#1C1B19] mb-2">
                    Kéo thả bức ảnh vào đây
                  </h3>
                  <p className="text-[13px] text-[#8C8275] max-w-md mx-auto mb-6 leading-relaxed">
                    Ảnh được nén tối đa 1200px (JPEG 0.8), tải lên Firebase Storage và phân tích
                    bởi Gemini Vision để gợi ý caption tiếng Việt.
                  </p>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Chọn ảnh từ máy</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="min-h-[44px] px-6 border border-[#E2DDD5] bg-white hover:border-[#1C1B19] text-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Chụp ảnh</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Image Preview + Visual Analysis */}
              <div className="lg:col-span-5 border border-[#E2DDD5] bg-white">
                <div className="aspect-[4/3] bg-[#ECE8E0] overflow-hidden relative">
                  <img
                    src={imageDataUrl}
                    alt="Xem trước ảnh tải lên"
                    className="w-full h-full object-cover"
                  />
                </div>

                {imageInfo && (
                  <div className="px-4 py-2.5 border-t border-[#E2DDD5] flex items-center justify-between text-[11px] text-[#8C8275] tabular-nums">
                    <span>
                      {imageInfo.width} × {imageInfo.height} px · JPEG{" "}
                      {imageInfo.sizeKB} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="text-[#8A6B49] hover:text-[#1C1B19] uppercase tracking-[0.12em] font-medium cursor-pointer py-1"
                    >
                      Đổi ảnh khác
                    </button>
                  </div>
                )}

                {visualAnalysis && (
                  <VisualAnalysisStrip analysis={visualAnalysis} compact />
                )}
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
                    Ngữ cảnh khoảnh khắc
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {CONTEXTS.map((ctx) => {
                      const active = selectedContext === ctx;
                      return (
                        <button
                          key={ctx}
                          type="button"
                          onClick={() => handleContextChange(ctx)}
                          disabled={isAnalyzingAI}
                          className={`min-h-[40px] px-3.5 text-[12px] border transition-colors cursor-pointer whitespace-nowrap ${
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
                        3 gợi ý từ Gemini Vision
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleRegenerate}
                      disabled={isAnalyzingAI}
                      className="min-h-[40px] px-3 border border-[#E2DDD5] bg-white hover:border-[#1C1B19] disabled:opacity-50 text-[11px] tracking-[0.12em] uppercase text-[#1C1B19] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
                        Gemini đang quan sát ánh sáng và viết caption tiếng Việt...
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
                </div>

                {/* Editable Caption, Hashtags, Location */}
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
                      placeholder="Nhập hoặc chỉnh sửa lời bình cho bức ảnh..."
                      className="w-full p-3.5 border border-[#E2DDD5] bg-white font-serif text-[19px] leading-relaxed text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-white text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="location-editor"
                        className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                      >
                        Địa điểm (tuỳ chọn)
                      </label>
                      <input
                        id="location-editor"
                        type="text"
                        value={locationLabel}
                        onChange={(e) => setLocationLabel(e.target.value)}
                        placeholder="Ví dụ: Quận 3, Sài Gòn"
                        className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-white text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {errorMessage && !imageDataUrl && (
            <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3.5 flex items-center gap-2.5 text-[13px] text-[#8B2E2E]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Footer Submit Bar */}
          <div className="pt-4 border-t border-[#E2DDD5] flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[44px] px-6 border border-[#E2DDD5] text-[#1C1B19] hover:border-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!imageDataUrl || isCompressing || isPublishing}
              className="min-h-[44px] px-7 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isPublishing && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {isPublishing ? "Đang tải lên Firebase..." : "Đăng khoảnh khắc"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

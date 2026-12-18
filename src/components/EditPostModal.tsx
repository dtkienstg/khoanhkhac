import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Save,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
  Star,
  Check,
  Cloud,
  CloudOff,
  Sparkles,
} from "lucide-react";
import { getPostImages } from "../data/samplePosts";
import { getEffectiveTimeOfDay } from "../utils/momentMenus";
import { getDisplayDate } from "../utils/locationAndTime";
import {
  CaptionStyle,
  DetectedContext,
  GeoCoordinates,
  MomentPost,
  TimeOfDayKey,
  VisualAnalysis,
} from "../types";
import {
  analyzeMultipleImageVisuals,
  compressImageToJpeg,
} from "../utils/imageProcessor";
import { resolveMomentMediaForSave } from "../services/momentService";
import { requestAnalyzeImages } from "../services/aiService";
import { LocationAndTimeFields } from "./LocationAndTimeFields";
import { AiRewriteBar } from "./AiRewriteBar";

interface EditPostModalProps {
  post: MomentPost | null;
  firebaseUid: string | null;
  isFirebaseAdmin: boolean;
  getAuthToken: () => Promise<string | null>;
  onClose: () => void;
  onOpenAuth?: () => void;
  onSave: (
    postId: string,
    patch: {
      imageUrl?: string;
      imageUrls?: string[];
      storagePath?: string;
      storagePaths?: string[];
      caption: string;
      hashtags: string[];
      style: CaptionStyle;
      context: DetectedContext;
      timeOfDay?: TimeOfDayKey;
      capturedAt?: string;
      locationLabel?: string;
      coordinates?: GeoCoordinates | null;
      likes?: number;
      visualAnalysis?: VisualAnalysis;
    },
    options?: { silent?: boolean }
  ) => Promise<void>;
}

interface EditableMediaItem {
  id: string;
  src: string;
  storagePath?: string;
}

const MAX_PHOTOS = 8;
const STYLES: CaptionStyle[] = ["Thơ mộng", "Hài hước", "Tối giản", "Tích cực"];
const CONTEXTS: DetectedContext[] = [
  "Cà phê",
  "Hoàng hôn",
  "Ẩm thực",
  "Công việc",
  "Dạo phố",
  "Đời thường",
];

export const EditPostModal: React.FC<EditPostModalProps> = ({
  post,
  firebaseUid,
  isFirebaseAdmin,
  getAuthToken,
  onClose,
  onOpenAuth,
  onSave,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const initializedPostIdRef = useRef<string | null>(null);
  const lastSavedFingerprintRef = useRef<string>("");
  const autoSaveTimerRef = useRef<number | null>(null);
  const inFlightSaveRef = useRef<Promise<boolean> | null>(null);

  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState("");
  const [style, setStyle] = useState<CaptionStyle>("Thơ mộng");
  const [context, setContext] = useState<DetectedContext>("Đời thường");
  const [timeOfDay, setTimeOfDay] = useState<"auto" | TimeOfDayKey>("ban-mai");
  const [capturedAtIso, setCapturedAtIso] = useState<string>("");
  const [locationLabel, setLocationLabel] = useState("");
  const [coordinates, setCoordinates] = useState<GeoCoordinates | undefined>(
    undefined
  );
  const [likesCount, setLikesCount] = useState<number>(0);

  const [mediaItems, setMediaItems] = useState<EditableMediaItem[]>([]);
  const [mediaDirty, setMediaDirty] = useState(false);
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [isAnalyzingAI, setIsAnalyzingAI] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveState, setAutoSaveState] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle");
  const [errorMsg, setErrorMsg] = useState("");

  const buildFingerprint = (vals: {
    caption: string;
    hashtagsText: string;
    style: CaptionStyle;
    context: DetectedContext;
    timeOfDay: "auto" | TimeOfDayKey;
    capturedAtIso: string;
    locationLabel: string;
    coordinates?: GeoCoordinates;
    likesCount: number;
    mediaKeys: string[];
  }) =>
    JSON.stringify({
      c: vals.caption.trim(),
      h: vals.hashtagsText.trim(),
      s: vals.style,
      x: vals.context,
      t: vals.timeOfDay,
      d: vals.capturedAtIso,
      l: vals.locationLabel.trim(),
      g: vals.coordinates ?? null,
      k: Math.max(0, Math.floor(vals.likesCount)),
      m: vals.mediaKeys,
    });

  useEffect(() => {
    if (!post) {
      initializedPostIdRef.current = null;
      lastSavedFingerprintRef.current = "";
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
      return;
    }

    if (initializedPostIdRef.current === post.id) return;
    initializedPostIdRef.current = post.id;

    const initCaption = post.caption;
    const initTags = post.hashtags.join(" ");
    const initStyle = post.style;
    const initContext = post.context;
    const initTod = getEffectiveTimeOfDay(post);
    const initDate = getDisplayDate(post);
    const initLoc = post.locationLabel ?? "";
    const initCoords = post.coordinates;
    const initLikes = post.likes;

    const imgs = getPostImages(post);
    const paths = post.storagePaths ?? (post.storagePath ? [post.storagePath] : []);
    const initMedia = imgs.map((src, idx) => ({
      id: `ed_${idx}_${post.id}`,
      src,
      storagePath: paths[idx],
    }));

    setCaption(initCaption);
    setHashtagsText(initTags);
    setStyle(initStyle);
    setContext(initContext);
    setTimeOfDay(initTod);
    setCapturedAtIso(initDate);
    setLocationLabel(initLoc);
    setCoordinates(initCoords);
    setLikesCount(initLikes);
    setMediaItems(initMedia);
    setMediaDirty(false);
    setAiSuggestions([]);
    setAutoSaveState("idle");
    setErrorMsg("");

    lastSavedFingerprintRef.current = buildFingerprint({
      caption: initCaption,
      hashtagsText: initTags,
      style: initStyle,
      context: initContext,
      timeOfDay: initTod,
      capturedAtIso: initDate,
      locationLabel: initLoc,
      coordinates: initCoords,
      likesCount: initLikes,
      mediaKeys: initMedia.map((m) => m.id),
    });
  }, [post]);

  useEffect(() => {
    if (!post) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [post, onClose]);

  const currentFingerprint = post
    ? buildFingerprint({
        caption,
        hashtagsText,
        style,
        context,
        timeOfDay,
        capturedAtIso,
        locationLabel,
        coordinates,
        likesCount,
        mediaKeys: mediaItems.map((m) => m.id),
      })
    : "";

  const executeSave = async (silent: boolean): Promise<boolean> => {
    if (!post) return false;
    const trimmed = caption.trim();
    if (!trimmed) return false;

    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }

    const parsedTags = Array.from(
      new Set(
        hashtagsText
          .split(/[\s,]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => (t.startsWith("#") ? t : `#${t}`))
      )
    ).slice(0, 10);

    const targetFingerprint = currentFingerprint;

    const run = (async () => {
      if (silent) {
        setAutoSaveState("saving");
      } else {
        setIsSaving(true);
      }
      setErrorMsg("");

      try {
        let imageUrl: string | undefined;
        let imageUrls: string[] | undefined;
        let storagePath: string | undefined;
        let storagePaths: string[] | undefined;
        let nextVisuals: VisualAnalysis | undefined;

        if (mediaDirty && mediaItems.length > 0) {
          if (firebaseUid) {
            const mediaResult = await resolveMomentMediaForSave(
              mediaItems.map((m) => ({ src: m.src, storagePath: m.storagePath })),
              `${post.id}_rev`,
              firebaseUid
            );
            imageUrl = mediaResult.imageUrl;
            imageUrls = mediaResult.imageUrls;
            storagePath = mediaResult.storagePath;
            storagePaths = mediaResult.storagePaths;
          } else {
            imageUrl = mediaItems[0].src;
            imageUrls = mediaItems.map((m) => m.src);
            storagePath = undefined;
            storagePaths = undefined;
          }

          const hasNewLocalImage = mediaItems.some((m) =>
            m.src.startsWith("data:")
          );
          if (hasNewLocalImage) {
            const computed = await analyzeMultipleImageVisuals(
              mediaItems.map((m) => m.src)
            );
            nextVisuals = {
              ...computed,
              visualNote: post.visualAnalysis.visualNote,
            };
          }
        }

        await onSave(
          post.id,
          {
            imageUrl,
            imageUrls,
            storagePath,
            storagePaths,
            caption: trimmed,
            hashtags: parsedTags,
            style,
            context,
            timeOfDay: timeOfDay === "auto" ? undefined : timeOfDay,
            capturedAt: capturedAtIso || undefined,
            locationLabel: locationLabel.trim() || undefined,
            coordinates: coordinates ?? null,
            likes: Math.max(0, Math.floor(likesCount)),
            visualAnalysis: nextVisuals,
          },
          { silent }
        );

        lastSavedFingerprintRef.current = targetFingerprint;
        if (mediaDirty) {
          setMediaDirty(false);
        }
        setAutoSaveState("saved");
        return true;
      } catch (err: unknown) {
        setAutoSaveState("error");
        setErrorMsg(
          err instanceof Error ? err.message : "Không thể lưu thay đổi bài viết."
        );
        return false;
      } finally {
        if (!silent) {
          setIsSaving(false);
        }
        inFlightSaveRef.current = null;
      }
    })();

    inFlightSaveRef.current = run;
    return run;
  };

  useEffect(() => {
    if (!post || isProcessingImg || isSaving) return;
    if (!caption.trim()) return;
    if (!lastSavedFingerprintRef.current) return;
    if (currentFingerprint === lastSavedFingerprintRef.current && !mediaDirty) {
      return;
    }

    setAutoSaveState((prev) => (prev === "saving" ? prev : "pending"));
    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void executeSave(true);
    }, 1500);

    return () => {
      if (autoSaveTimerRef.current) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [currentFingerprint, mediaDirty, isProcessingImg, isSaving, post?.id]);

  if (!post) return null;

  const handleAnalyzeExistingWithAI = async () => {
    if (mediaItems.length === 0 || isAnalyzingAI) return;
    const token = await getAuthToken();
    if (!token) {
      setErrorMsg("Vui lòng đăng nhập tài khoản Admin để dùng AI đọc ảnh.");
      return;
    }
    setIsAnalyzingAI(true);
    setErrorMsg("");
    try {
      const base64Images = mediaItems
        .map((m) => m.src)
        .filter((s) => s.startsWith("data:"));
      const remoteUrls = mediaItems
        .map((m) => m.src)
        .filter((s) => s.startsWith("https://"));

      const result = await requestAnalyzeImages(
        {
          imagesBase64: base64Images.length > 0 ? base64Images : undefined,
          imageUrls: base64Images.length === 0 ? remoteUrls : undefined,
          style,
          context,
          locationHint: locationLabel,
        },
        token
      );
      if (result.captions.length > 0) {
        setAiSuggestions(result.captions);
        setCaption(result.captions[0]);
      }
      if (result.hashtags.length > 0) {
        setHashtagsText(result.hashtags.join(" "));
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không thể phân tích ảnh bài viết qua Gemini Vision."
      );
    } finally {
      setIsAnalyzingAI(false);
    }
  };

  const handleAddPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      f.type.startsWith("image/")
    );
    e.target.value = "";
    if (files.length === 0) return;

    const remaining = MAX_PHOTOS - mediaItems.length;
    if (remaining <= 0) {
      setErrorMsg(`Tối đa ${MAX_PHOTOS} ảnh cho mỗi khoảnh khắc.`);
      return;
    }

    setErrorMsg("");
    setIsProcessingImg(true);
    try {
      const added: EditableMediaItem[] = [];
      for (const file of files.slice(0, remaining)) {
        const compressed = await compressImageToJpeg(file, 1200, 0.8);
        added.push({
          id: `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          src: compressed.dataUrl,
        });
      }
      setMediaItems((prev) => [...prev, ...added]);
      setMediaDirty(true);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể xử lý ảnh mới."
      );
    } finally {
      setIsProcessingImg(false);
    }
  };

  const handleRemoveMedia = (idx: number) => {
    if (mediaItems.length <= 1) return;
    setMediaItems((prev) => prev.filter((_, i) => i !== idx));
    setMediaDirty(true);
  };

  const handlePromoteMedia = (idx: number) => {
    if (idx <= 0 || idx >= mediaItems.length) return;
    const picked = mediaItems[idx];
    setMediaItems((prev) => [picked, ...prev.filter((_, i) => i !== idx)]);
    setMediaDirty(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim()) return;

    if (autoSaveTimerRef.current) {
      window.clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    if (inFlightSaveRef.current) {
      await inFlightSaveRef.current;
    }

    if (
      currentFingerprint === lastSavedFingerprintRef.current &&
      !mediaDirty &&
      autoSaveState === "saved"
    ) {
      onClose();
      return;
    }

    const ok = await executeSave(false);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-post-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-2xl max-h-[92dvh] bg-[var(--lumina-surface)] text-[var(--lumina-ink)] border border-[var(--lumina-border)] rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto mt-2.5 shrink-0" />
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] flex items-center justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-muted)]">
              Biên tập viên · Lumina
            </p>
            <h2
              id="edit-post-title"
              className="font-serif text-[24px] sm:text-[26px] text-[var(--lumina-ink)] leading-tight font-normal"
            >
              Chỉnh sửa khoảnh khắc
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ chỉnh sửa"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="edit-moment-form"
          onSubmit={handleSubmit}
          className="flex-1 p-4 sm:p-6 space-y-5 overflow-y-auto"
        >
          {/* Sync Scope & Auto-save Banner */}
          <div
            className={`px-3.5 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-[12px] ${
              isFirebaseAdmin
                ? "border-[var(--lumina-accent)]/40 bg-[var(--lumina-surface-alt)] text-[var(--lumina-ink)]"
                : "border-[#8B2E2E]/35 bg-[var(--lumina-surface-alt)] text-[#B94040]"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isFirebaseAdmin ? (
                <Cloud className="w-4 h-4 text-[var(--lumina-accent)] shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 text-[#B94040] shrink-0" />
              )}
              <span className="leading-snug">
                {isFirebaseAdmin
                  ? "Đang đồng bộ Cloud: mọi chỉnh sửa tự động lưu lên Firebase cho mọi thiết bị."
                  : "Chế độ chỉ lưu trên máy này: thiết bị khác chưa thấy thay đổi."}
              </span>
            </div>

            {!isFirebaseAdmin && onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="px-2.5 py-1 border border-[#8B2E2E]/40 bg-[var(--lumina-surface)] hover:bg-[#8B2E2E] hover:text-white text-[10px] font-medium tracking-[0.12em] uppercase transition-colors cursor-pointer shrink-0"
              >
                Bật đồng bộ Cloud
              </button>
            )}
          </div>

          {/* Multi-photo gallery editor + 1-click AI Vision Captioning */}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handleAddPhotos}
            className="hidden"
          />
          <div className="border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)]">
                Bộ ảnh bài viết ({mediaItems.length}/{MAX_PHOTOS})
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAnalyzeExistingWithAI}
                  disabled={isAnalyzingAI || mediaItems.length === 0}
                  className="min-h-[40px] px-3 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] disabled:opacity-50 text-[10px] font-medium tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {isAnalyzingAI ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{isAnalyzingAI ? "AI đang đọc ảnh..." : "AI tự viết caption"}</span>
                </button>
                {mediaItems.length < MAX_PHOTOS && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={isProcessingImg}
                    className="min-h-[40px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {isProcessingImg ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>Thêm ảnh</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {mediaItems.map((item, idx) => (
                <div
                  key={item.id}
                  className={`relative shrink-0 w-28 aspect-[4/3] border overflow-hidden ${
                    idx === 0
                      ? "border-[var(--lumina-accent)]"
                      : "border-[var(--lumina-border)]"
                  }`}
                >
                  <img
                    src={item.src}
                    alt={`Ảnh ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {idx === 0 ? (
                    <span className="absolute bottom-1 left-1 bg-[var(--lumina-accent)] text-[var(--lumina-accent-fg)] px-1.5 py-0.5 text-[9px] tracking-[0.1em] uppercase inline-flex items-center gap-1">
                      <Star className="w-2.5 h-2.5 fill-current" />
                      Bìa
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePromoteMedia(idx)}
                      className="absolute bottom-1 left-1 bg-[#1C1B19]/80 hover:bg-[var(--lumina-accent)] text-white px-1.5 py-0.5 text-[9px] tracking-[0.08em] uppercase cursor-pointer"
                    >
                      Đặt bìa
                    </button>
                  )}

                  {mediaItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveMedia(idx)}
                      aria-label={`Xóa ảnh ${idx + 1}`}
                      className="absolute top-0 right-0 w-7 h-7 bg-[#1C1B19]/80 hover:bg-[#8B2E2E] text-white flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {aiSuggestions.length > 0 && (
              <div className="pt-2 border-t border-[var(--lumina-border)] space-y-1.5">
                <p className="text-[10px] tracking-[0.14em] uppercase text-[var(--lumina-accent)]">
                  3 gợi ý mới từ Gemini Vision (chạm để chọn)
                </p>
                {aiSuggestions.map((sg, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCaption(sg)}
                    className={`w-full text-left p-2.5 border font-serif text-[16px] leading-snug transition-colors cursor-pointer ${
                      caption === sg
                        ? "border-[var(--lumina-accent)] bg-[var(--lumina-surface)]"
                        : "border-[var(--lumina-border)] bg-[var(--lumina-surface)]/70"
                    }`}
                  >
                    {sg}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="edit-caption"
                className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5"
              >
                Lời bình (Caption)
              </label>
              <textarea
                id="edit-caption"
                rows={3}
                required
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="w-full p-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] font-serif text-[20px] leading-relaxed text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
              />
            </div>

            <AiRewriteBar
              caption={caption}
              context={context}
              locationLabel={locationLabel}
              getAuthToken={getAuthToken}
              onApplyRewrite={(nextCap, extraTags) => {
                setCaption(nextCap);
                if (extraTags.length > 0) {
                  const existing = hashtagsText
                    .split(/[\s,]+/)
                    .map((t) => t.trim())
                    .filter(Boolean);
                  const merged = Array.from(
                    new Set([...existing, ...extraTags])
                  ).slice(0, 10);
                  setHashtagsText(merged.join(" "));
                }
              }}
              onError={(msg) => setErrorMsg(msg)}
            />
          </div>

          <div>
            <span className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-2">
              Phong cách
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`min-h-[44px] px-3 text-[12px] border transition-colors cursor-pointer ${
                    style === s
                      ? "bg-[var(--lumina-btn-bg)] border-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)]"
                      : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-2">
              Ngữ cảnh / Hoạt động
            </span>
            <div className="flex flex-nowrap sm:flex-wrap gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
              {CONTEXTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setContext(c)}
                  className={`min-h-[42px] px-3.5 text-[12px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    context === c
                      ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                      : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="edit-hashtags"
                className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5"
              >
                Hashtag
              </label>
              <input
                id="edit-hashtags"
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-likes"
                className="block text-[10px] tracking-[0.16em] uppercase text-[var(--lumina-muted)] mb-1.5"
              >
                Lượt thích gốc
              </label>
              <input
                id="edit-likes"
                type="number"
                min={0}
                value={likesCount}
                onChange={(e) => setLikesCount(Number(e.target.value) || 0)}
                className="w-full min-h-[44px] px-3.5 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[16px] sm:text-[13px] tabular-nums text-[var(--lumina-ink)] focus:outline-none focus:border-[var(--lumina-accent)]"
              />
            </div>
          </div>

          <LocationAndTimeFields
            capturedAtIso={capturedAtIso}
            onChangeCapturedAtIso={setCapturedAtIso}
            timeOfDay={timeOfDay}
            onChangeTimeOfDay={setTimeOfDay}
            allowAutoTimeOfDay={false}
            locationLabel={locationLabel}
            onChangeLocationLabel={setLocationLabel}
            coordinates={coordinates}
            onChangeCoordinates={setCoordinates}
          />

          {errorMsg && (
            <div className="border border-[#8B2E2E]/40 bg-[var(--lumina-surface-alt)] p-3 flex items-start gap-2 text-[12px] text-[#B94040]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </form>

        {/* Pinned Thumb-Zone Auto-save Status + Save & Close Bar */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-t border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] pb-safe flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="text-[11px] text-[var(--lumina-muted)] inline-flex items-center gap-1.5 min-h-[20px]">
            {autoSaveState === "saving" && (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--lumina-accent)]" />
                <span>Đang tự động lưu...</span>
              </>
            )}
            {autoSaveState === "pending" && (
              <span>Chờ tự động lưu thay đổi...</span>
            )}
            {autoSaveState === "saved" && (
              <>
                <Check className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                <span className="text-[var(--lumina-accent)]">
                  {isFirebaseAdmin
                    ? "Đã tự động lưu lên Firebase"
                    : "Đã tự động lưu trên máy này"}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 sm:ml-auto w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="submit"
              form="edit-moment-form"
              disabled={isSaving || isProcessingImg || !caption.trim()}
              className="flex-1 sm:flex-none min-h-[44px] px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] disabled:opacity-50 text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Lưu &amp; Đóng</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

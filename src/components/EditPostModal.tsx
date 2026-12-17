import React, { useEffect, useRef, useState } from "react";
import { X, Save, Loader2, Upload, AlertCircle } from "lucide-react";
import {
  CaptionStyle,
  DetectedContext,
  MomentPost,
  VisualAnalysis,
} from "../types";
import { analyzeImageVisuals, compressImageToJpeg } from "../utils/imageProcessor";
import { uploadMomentImageToStorage } from "../services/momentService";

interface EditPostModalProps {
  post: MomentPost | null;
  firebaseUid: string | null;
  onClose: () => void;
  onSave: (
    postId: string,
    patch: {
      imageUrl?: string;
      storagePath?: string;
      caption: string;
      hashtags: string[];
      style: CaptionStyle;
      context: DetectedContext;
      locationLabel?: string;
      likes?: number;
      visualAnalysis?: VisualAnalysis;
    }
  ) => Promise<void>;
}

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
  onClose,
  onSave,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const [hashtagsText, setHashtagsText] = useState("");
  const [style, setStyle] = useState<CaptionStyle>("Thơ mộng");
  const [context, setContext] = useState<DetectedContext>("Đời thường");
  const [locationLabel, setLocationLabel] = useState("");
  const [likesCount, setLikesCount] = useState<number>(0);

  const [replacementDataUrl, setReplacementDataUrl] = useState<string | null>(
    null
  );
  const [replacementVisuals, setReplacementVisuals] =
    useState<VisualAnalysis | null>(null);
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!post) return;
    setCaption(post.caption);
    setHashtagsText(post.hashtags.join(" "));
    setStyle(post.style);
    setContext(post.context);
    setLocationLabel(post.locationLabel ?? "");
    setLikesCount(post.likes);
    setReplacementDataUrl(null);
    setReplacementVisuals(null);
    setErrorMsg("");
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

  if (!post) return null;

  const handleSelectReplacement = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Vui lòng chọn tệp ảnh hợp lệ.");
      return;
    }
    setErrorMsg("");
    setIsProcessingImg(true);
    try {
      const compressed = await compressImageToJpeg(file, 1200, 0.8);
      const visuals = await analyzeImageVisuals(compressed.dataUrl);
      setReplacementDataUrl(compressed.dataUrl);
      setReplacementVisuals({
        ...visuals,
        visualNote: post.visualAnalysis.visualNote,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể xử lý ảnh mới."
      );
    } finally {
      setIsProcessingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = caption.trim();
    if (!trimmed) return;

    const parsedTags = Array.from(
      new Set(
        hashtagsText
          .split(/[\s,]+/)
          .map((t) => t.trim())
          .filter(Boolean)
          .map((t) => (t.startsWith("#") ? t : `#${t}`))
      )
    ).slice(0, 10);

    setIsSaving(true);
    setErrorMsg("");
    try {
      let imageUrl: string | undefined;
      let storagePath: string | undefined;
      if (replacementDataUrl) {
        if (!firebaseUid) {
          throw new Error(
            "Vui lòng xác thực tài khoản quản trị Firebase trong mục Đăng nhập để tải ảnh mới."
          );
        }
        const uploaded = await uploadMomentImageToStorage(
          replacementDataUrl,
          `${post.id}_rev_${Date.now()}`,
          firebaseUid
        );
        imageUrl = uploaded.imageUrl;
        storagePath = uploaded.storagePath;
      }

      await onSave(post.id, {
        imageUrl,
        storagePath,
        caption: trimmed,
        hashtags: parsedTags,
        style,
        context,
        locationLabel: locationLabel.trim() || undefined,
        likes: Math.max(0, Math.floor(likesCount)),
        visualAnalysis: replacementVisuals ?? undefined,
      });
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Không thể lưu thay đổi bài viết."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1B19]/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-post-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-2xl max-h-[92vh] bg-white border border-[#E2DDD5] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275]">
              Biên tập viên · Lumina
            </p>
            <h2
              id="edit-post-title"
              className="font-serif text-[26px] text-[#1C1B19] leading-tight font-normal"
            >
              Chỉnh sửa khoảnh khắc
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ chỉnh sửa"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-5 overflow-y-auto pb-safe"
        >
          {/* Photo Replacement */}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleSelectReplacement}
            className="hidden"
          />
          <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-3.5 flex flex-col sm:flex-row sm:items-center gap-4">
            <img
              src={replacementDataUrl || post.imageUrl}
              alt="Ảnh bài viết"
              className="w-full sm:w-32 aspect-[4/3] object-cover border border-[#E2DDD5] shrink-0"
            />
            <div className="flex-1 space-y-2">
              <p className="text-[12px] text-[#8C8275]">
                Thay thế ảnh mới cho khoảnh khắc này (tự động nén 1200px &amp; phân tích màu lại).
              </p>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={isProcessingImg}
                className="min-h-[40px] px-4 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {isProcessingImg ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>Đổi ảnh khác</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-caption"
              className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
            >
              Lời bình (Caption)
            </label>
            <textarea
              id="edit-caption"
              rows={3}
              required
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full p-3.5 border border-[#E2DDD5] bg-[#FAF9F6] font-serif text-[20px] leading-relaxed text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
            />
          </div>

          <div>
            <span className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-2">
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
                      ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                      : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-2">
              Ngữ cảnh
            </span>
            <div className="flex flex-wrap gap-2">
              {CONTEXTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setContext(c)}
                  className={`min-h-[40px] px-3.5 text-[12px] border transition-colors cursor-pointer ${
                    context === c
                      ? "bg-[#8A6B49] border-[#8A6B49] text-white"
                      : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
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
                className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
              >
                Hashtag
              </label>
              <input
                id="edit-hashtags"
                type="text"
                value={hashtagsText}
                onChange={(e) => setHashtagsText(e.target.value)}
                className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
              />
            </div>

            <div>
              <label
                htmlFor="edit-likes"
                className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
              >
                Lượt thích gốc
              </label>
              <input
                id="edit-likes"
                type="number"
                min={0}
                value={likesCount}
                onChange={(e) => setLikesCount(Number(e.target.value) || 0)}
                className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[13px] tabular-nums text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-location"
              className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
            >
              Địa điểm
            </label>
            <input
              id="edit-location"
              type="text"
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="Ví dụ: Quận 1, Sài Gòn"
              className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
            />
          </div>

          {errorMsg && (
            <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-4 border-t border-[#E2DDD5] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 border border-[#E2DDD5] text-[#1C1B19] hover:border-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSaving || isProcessingImg || !caption.trim()}
              className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Volume2,
  Square,
  Loader2,
  MapPin,
  ImageDown,
  Music,
} from "lucide-react";
import { getPostImages } from "../data/samplePosts";
import { AmbientSoundId, MomentPost } from "../types";
import { formatCoordinates, getDisplayDate } from "../utils/locationAndTime";
import { formatVietnameseDate } from "../utils/storage";
import { requestAiSpeech } from "../services/aiService";
import { AMBIENT_SOUNDS } from "../utils/ambientAudio";

interface LightboxModalProps {
  post: MomentPost | null;
  initialPhotoIndex?: number;
  currentIndex: number;
  totalCount: number;
  lightboxGlow?: boolean;
  ambientSound?: AmbientSoundId;
  onChangeAmbientSound?: (sound: AmbientSoundId) => void;
  onOpenPostcard?: (post: MomentPost) => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export const LightboxModal: React.FC<LightboxModalProps> = ({
  post,
  initialPhotoIndex = 0,
  currentIndex,
  totalCount,
  lightboxGlow = true,
  ambientSound = "off",
  onChangeAmbientSound,
  onOpenPostcard,
  onPrev,
  onNext,
  onClose,
}) => {
  const [photoIndex, setPhotoIndex] = useState(initialPhotoIndex);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isSlideshow, setIsSlideshow] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeTriggeredRef = useRef(false);
  const speechAudioRef = useRef<HTMLAudioElement | null>(null);
  const [isSpeechLoading, setIsSpeechLoading] = useState(false);
  const [isSpeechPlaying, setIsSpeechPlaying] = useState(false);
  const [speechCache, setSpeechCache] = useState<Record<string, string>>({});

  const postImages = post ? getPostImages(post) : [];
  const safePhotoIndex = Math.min(
    photoIndex,
    Math.max(0, postImages.length - 1)
  );
  const activeImageUrl = postImages[safePhotoIndex] || post?.imageUrl || "";
  const canNavigate = totalCount > 1 || postImages.length > 1;

  useEffect(() => {
    setPhotoIndex(initialPhotoIndex);
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
    if (speechAudioRef.current) {
      speechAudioRef.current.pause();
      speechAudioRef.current = null;
    }
    setIsSpeechPlaying(false);
  }, [post?.id, initialPhotoIndex]);

  const handleStepPrev = useCallback(() => {
    setIsZoomed(false);
    if (safePhotoIndex > 0) {
      setPhotoIndex((p) => p - 1);
    } else if (totalCount > 1) {
      onPrev();
    } else if (postImages.length > 1) {
      setPhotoIndex(postImages.length - 1);
    }
  }, [safePhotoIndex, totalCount, postImages.length, onPrev]);

  const handleStepNext = useCallback(() => {
    setIsZoomed(false);
    if (safePhotoIndex + 1 < postImages.length) {
      setPhotoIndex((p) => p + 1);
    } else if (totalCount > 1) {
      onNext();
    } else if (postImages.length > 1) {
      setPhotoIndex(0);
    }
  }, [safePhotoIndex, postImages.length, totalCount, onNext]);

  useEffect(() => {
    if (!post) {
      setIsSlideshow(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && canNavigate) handleStepPrev();
      if (e.key === "ArrowRight" && canNavigate) handleStepNext();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [post, canNavigate, handleStepPrev, handleStepNext, onClose]);

  useEffect(() => {
    if (!post || !isSlideshow || !canNavigate) return;
    const timer = window.setInterval(() => {
      handleStepNext();
    }, 4500);
    return () => window.clearInterval(timer);
  }, [post, isSlideshow, canNavigate, handleStepNext]);

  useEffect(() => {
    if (!post && speechAudioRef.current) {
      speechAudioRef.current.pause();
      speechAudioRef.current = null;
      setIsSpeechPlaying(false);
    }
  }, [post]);

  const handleToggleSpeech = async () => {
    if (!post) return;
    if (isSpeechPlaying && speechAudioRef.current) {
      speechAudioRef.current.pause();
      speechAudioRef.current.currentTime = 0;
      setIsSpeechPlaying(false);
      return;
    }
    if (isSpeechLoading) return;

    const playUrl = async (url: string) => {
      if (speechAudioRef.current) {
        speechAudioRef.current.pause();
      }
      const audio = new Audio(url);
      speechAudioRef.current = audio;
      audio.onended = () => setIsSpeechPlaying(false);
      audio.onerror = () => setIsSpeechPlaying(false);
      setIsSpeechPlaying(true);
      await audio.play();
    };

    const cached = speechCache[post.id];
    if (cached) {
      await playUrl(cached);
      return;
    }

    setIsSpeechLoading(true);
    try {
      const audioUrl = await requestAiSpeech({
        text: post.caption,
        voice: "Kore",
      });
      setSpeechCache((prev) => ({ ...prev, [post.id]: audioUrl }));
      await playUrl(audioUrl);
    } catch {
      setIsSpeechPlaying(false);
    } finally {
      setIsSpeechLoading(false);
    }
  };

  if (!post) return null;

  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (swipeTriggeredRef.current) return;
    setIsSlideshow(false);
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(
      0,
      Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)
    );
    const yPct = Math.max(
      0,
      Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)
    );

    if (!isZoomed) {
      setZoomOrigin({ x: xPct, y: yPct });
      setIsZoomed(true);
    } else {
      setIsZoomed(false);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isZoomed || e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
    swipeTriggeredRef.current = false;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isZoomed || !touchStartRef.current) return;
    const end = e.changedTouches[0];
    const dx = end ? end.clientX - touchStartRef.current.x : 0;
    const dy = end ? end.clientY - touchStartRef.current.y : 0;
    touchStartRef.current = null;
    if (dy > 85 && Math.abs(dy) > Math.abs(dx) * 1.35) {
      swipeTriggeredRef.current = true;
      setIsSlideshow(false);
      onClose();
      return;
    }
    if (canNavigate && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy)) {
      swipeTriggeredRef.current = true;
      setIsSlideshow(false);
      if (dx < 0) handleStepNext();
      else handleStepPrev();
      window.setTimeout(() => {
        swipeTriggeredRef.current = false;
      }, 240);
    }
  };

  const glowColors = post.visualAnalysis?.dominantColors;
  const primaryGlow = glowColors?.[0] || "#8A6B49";
  const secondaryGlow = glowColors?.[1] || "#3B3126";

  const cycleAmbientSound = () => {
    if (!onChangeAmbientSound) return;
    const order: AmbientSoundId[] = ["off", "rain", "cafe", "night"];
    const idx = order.indexOf(ambientSound);
    const next = order[(idx + 1) % order.length];
    onChangeAmbientSound(next);
  };

  const activeAmbientLabel =
    AMBIENT_SOUNDS.find((s) => s.id === ambientSound)?.name || "Nhạc nền";

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141311]/95 backdrop-blur-xs flex flex-col justify-between p-4 sm:p-8 pt-safe pb-safe overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Trình xem ảnh phóng lớn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {lightboxGlow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35 blur-[95px] transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 32% 35%, ${primaryGlow} 0%, transparent 55%), radial-gradient(circle at 68% 65%, ${secondaryGlow} 0%, transparent 55%)`,
          }}
        />
      )}

      {/* Top Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-[#F5F3EF]">
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] tracking-[0.16em] uppercase text-[#C9C2B8]">
          {totalCount > 1 && (
            <>
              <span className="tabular-nums text-white font-medium">
                Bài {currentIndex + 1}/{totalCount}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          {postImages.length > 1 && (
            <>
              <span className="tabular-nums text-[#C89B6E] font-medium">
                Ảnh {safePhotoIndex + 1}/{postImages.length}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span>{post.context}</span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span className="tabular-nums hidden sm:inline">
            {formatVietnameseDate(getDisplayDate(post))}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {onChangeAmbientSound && (
            <button
              type="button"
              onClick={cycleAmbientSound}
              aria-label="Đổi âm thanh không gian khi xem ảnh"
              className={`min-h-[44px] px-3 border text-[11px] tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                ambientSound !== "off"
                  ? "border-[#8A6B49] bg-[#8A6B49] text-white"
                  : "border-white/25 hover:border-white text-white"
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {ambientSound === "off" ? "Âm thanh" : activeAmbientLabel}
              </span>
            </button>
          )}

          {onOpenPostcard && (
            <button
              type="button"
              onClick={() => onOpenPostcard(post)}
              aria-label="Tạo thiệp ảnh nghệ thuật"
              className="min-h-[44px] px-3 border border-white/25 hover:border-white text-white text-[11px] tracking-[0.12em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ImageDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tạo thiệp</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleSpeech}
            disabled={isSpeechLoading}
            className={`min-h-[44px] px-3.5 border text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer ${
              isSpeechPlaying
                ? "border-[#8A6B49] bg-[#8A6B49] text-white"
                : "border-white/25 hover:border-white text-white"
            }`}
          >
            {isSpeechLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isSpeechPlaying ? (
              <Square className="w-3.5 h-3.5 fill-white" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {isSpeechLoading ? "Tạo giọng..." : isSpeechPlaying ? "Dừng đọc" : "Nghe AI"}
            </span>
          </button>
          {canNavigate && (
            <button
              type="button"
              onClick={() => {
                setIsZoomed(false);
                setIsSlideshow((s) => !s);
              }}
              className={`min-h-[44px] px-3.5 border text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer ${
                isSlideshow
                  ? "border-[#8A6B49] bg-[#8A6B49] text-white"
                  : "border-white/25 hover:border-white text-white"
              }`}
            >
              {isSlideshow ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Trình chiếu</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              setIsZoomed((z) => !z);
            }}
            className="min-h-[44px] px-3.5 border border-white/25 hover:border-white text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="w-4 h-4" />
                <span className="hidden sm:inline">Thu nhỏ</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-4 h-4" />
                <span className="hidden sm:inline">Phóng to</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng trình xem ảnh"
            className="min-h-[44px] min-w-[44px] border border-white/25 hover:border-white text-white inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Image Viewport with Prev/Next & touch swipe */}
      <div
        className="flex-1 flex items-center justify-center gap-2 sm:gap-5 my-3 overflow-hidden relative"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {canNavigate && (
          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              handleStepPrev();
            }}
            aria-label="Ảnh trước"
            className="hidden sm:inline-flex min-h-[48px] min-w-[48px] border border-white/20 hover:border-white bg-black/35 text-white items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        <div
          key={`${post.id}-${safePhotoIndex}`}
          onClick={handleImageClick}
          className={`lumina-lightbox-enter relative max-w-5xl max-h-[58dvh] sm:max-h-[70dvh] overflow-hidden border border-white/15 bg-black/40 select-none ${
            isZoomed ? "cursor-zoom-out" : "cursor-zoom-in"
          }`}
          title="Chạm trực tiếp vào ảnh để phóng to hoặc thu nhỏ tại điểm chạm"
        >
          <img
            src={activeImageUrl}
            alt={post.caption}
            referrerPolicy="no-referrer"
            className="max-h-[58dvh] sm:max-h-[70dvh] w-auto object-contain transition-transform duration-300 ease-out"
            style={{
              transform: isZoomed ? "scale(2.15)" : "scale(1)",
              transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
            }}
          />
        </div>

        {canNavigate && (
          <button
            type="button"
            onClick={() => {
              setIsSlideshow(false);
              handleStepNext();
            }}
            aria-label="Ảnh tiếp theo"
            className="hidden sm:inline-flex min-h-[48px] min-w-[48px] border border-white/20 hover:border-white bg-black/35 text-white items-center justify-center transition-colors cursor-pointer shrink-0 z-10"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Bottom Thumbnails (when multi-photo), Caption & Swatches */}
      <div className="max-w-4xl mx-auto w-full text-center space-y-3">
        {postImages.length > 1 && (
          <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-1">
            {postImages.map((imgUrl, idx) => (
              <button
                key={`${idx}-${imgUrl.slice(0, 24)}`}
                type="button"
                onClick={() => {
                  setIsSlideshow(false);
                  setIsZoomed(false);
                  setPhotoIndex(idx);
                }}
                aria-label={`Xem khung ${idx + 1}`}
                className={`shrink-0 w-12 h-9 border overflow-hidden transition-all cursor-pointer ${
                  idx === safePhotoIndex
                    ? "border-[#C89B6E] scale-105 opacity-100"
                    : "border-white/20 opacity-55 hover:opacity-90"
                }`}
              >
                <img
                  src={imgUrl}
                  alt={`Thu nhỏ ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <p className="font-serif italic text-[17px] sm:text-[24px] text-white/95 leading-snug line-clamp-2 sm:line-clamp-3">
          “{post.caption}”
        </p>

        {canNavigate && (
          <div className="sm:hidden flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                setIsSlideshow(false);
                handleStepPrev();
              }}
              aria-label="Ảnh trước"
              className="min-h-[44px] flex-1 max-w-[140px] border border-white/25 active:border-white bg-white/10 text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Trước</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSlideshow(false);
                handleStepNext();
              }}
              aria-label="Ảnh tiếp theo"
              className="min-h-[44px] flex-1 max-w-[140px] border border-white/25 active:border-white bg-white/10 text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Tiếp</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-4 text-[11px] text-[#C9C2B8]">
          {post.locationLabel && (
            <>
              <span className="inline-flex items-center gap-1 text-white/90">
                <MapPin className="w-3 h-3 text-[#C89B6E]" />
                {post.locationLabel}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
            </>
          )}
          {post.coordinates && (
            <>
              <span className="tabular-nums text-[#C89B6E]">
                {formatCoordinates(post.coordinates)}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
            </>
          )}
          <span className="hidden sm:inline">
            Chạm vào ảnh để phóng to · Vuốt hoặc bấm ← → để chuyển ảnh
          </span>
          <span className="sm:hidden">
            Chạm ảnh để phóng to · Vuốt xuống để đóng
          </span>
        </div>
      </div>
    </div>
  );
};

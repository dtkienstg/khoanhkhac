import React, { useEffect, useRef, useState } from "react";
import {
  Heart,
  MessageSquare,
  Bookmark,
  Copy,
  Check,
  Trash2,
  Pencil,
  Send,
  Loader2,
  Volume2,
  Square,
  Sparkles,
  Music2,
  Camera,
  MapPin,
} from "lucide-react";
import { CommentItem, MomentPost } from "../types";
import { getPostImages } from "../data/samplePosts";
import { getEffectiveTimeOfDay, getTimeOfDayMeta } from "../utils/momentMenus";
import { formatCoordinates, getDisplayDate } from "../utils/locationAndTime";
import { formatVietnameseDate } from "../utils/storage";
import { fetchCommentsForMoment } from "../services/momentService";
import {
  AiInsightResult,
  requestAiInsight,
  requestAiSpeech,
} from "../services/aiService";
import { InteractivePhoto } from "./InteractivePhoto";

interface PostCardProps {
  post: MomentPost;
  revealIndex: number;
  featured?: boolean;
  isAdmin: boolean;
  isEditMode: boolean;
  isFirebaseAdmin: boolean;
  onToggleLike: (id: string) => void;
  onToggleSave: (id: string) => void;
  onAddComment: (
    id: string,
    author: string,
    content: string
  ) => Promise<CommentItem | null>;
  onDeleteComment: (postId: string, commentId: string) => Promise<void>;
  onRequestEdit: (post: MomentPost) => void;
  onRequestDelete: (post: MomentPost) => void;
  onOpenLightbox: (post: MomentPost, initialPhotoIndex?: number) => void;
  onCopySuccess: (message: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  revealIndex,
  featured = false,
  isAdmin,
  isEditMode,
  isFirebaseAdmin,
  onToggleLike,
  onToggleSave,
  onAddComment,
  onDeleteComment,
  onRequestEdit,
  onRequestDelete,
  onOpenLightbox,
  onCopySuccess,
}) => {
  const cardRef = useRef<HTMLElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [cloudComments, setCloudComments] = useState<CommentItem[] | null>(
    null
  );
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentAuthor, setCommentAuthor] = useState("");
  const [commentText, setCommentText] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [copied, setCopied] = useState(false);
  const [likeAnimating, setLikeAnimating] = useState(false);
  const [saveAnimating, setSaveAnimating] = useState(false);

  // AI Speech (Gemini TTS) & Deep Insight states
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [cachedAudioUrl, setCachedAudioUrl] = useState<string>("");
  const [isLoadingSpeech, setIsLoadingSpeech] = useState(false);
  const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);

  const [showAiInsight, setShowAiInsight] = useState(false);
  const [aiInsight, setAiInsight] = useState<AiInsightResult | null>(null);
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);
  const [insightError, setInsightError] = useState("");

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    if (prefersReduced || typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const displayedComments = cloudComments ?? post.comments;

  const handleToggleComments = async () => {
    const nextState = !showComments;
    setShowComments(nextState);
    if (nextState && !post.isLocalSample && cloudComments === null) {
      setIsLoadingComments(true);
      try {
        const loaded = await fetchCommentsForMoment(post.id);
        setCloudComments(loaded);
      } catch {
        setCloudComments(post.comments);
      } finally {
        setIsLoadingComments(false);
      }
    }
  };

  const handleCopy = async () => {
    const textToCopy = [post.caption, post.hashtags.join(" ")]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      onCopySuccess("Đã sao chép caption và hashtag.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopySuccess("Không thể truy cập bảng nhớ tạm trên trình duyệt này.");
    }
  };

  const handleLikeClick = () => {
    setLikeAnimating(true);
    onToggleLike(post.id);
    window.setTimeout(() => setLikeAnimating(false), 440);
  };

  const handleSaveClick = () => {
    setSaveAnimating(true);
    onToggleSave(post.id);
    window.setTimeout(() => setSaveAnimating(false), 440);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commentText.trim();
    if (!trimmed || !isAdmin) return;
    setIsSubmittingComment(true);
    try {
      const created = await onAddComment(
        post.id,
        commentAuthor.trim() || "Admin",
        trimmed
      );
      if (created) {
        setCloudComments((prev) => [...(prev ?? post.comments), created]);
      }
      setCommentText("");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleRemoveComment = async (commentId: string) => {
    if (!isAdmin) return;
    await onDeleteComment(post.id, commentId);
    setCloudComments((prev) =>
      (prev ?? post.comments).filter((c) => c.id !== commentId)
    );
  };

  const handleToggleSpeech = async () => {
    if (isPlayingSpeech && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlayingSpeech(false);
      return;
    }

    if (isLoadingSpeech) return;

    const playDataUrl = async (url: string) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setIsPlayingSpeech(false);
      audio.onerror = () => {
        setIsPlayingSpeech(false);
        onCopySuccess("Không thể phát tệp âm thanh trên trình duyệt này.");
      };
      setIsPlayingSpeech(true);
      await audio.play();
    };

    if (cachedAudioUrl) {
      await playDataUrl(cachedAudioUrl);
      return;
    }

    setIsLoadingSpeech(true);
    try {
      const audioUrl = await requestAiSpeech({
        text: post.caption,
        voice: "Kore",
      });
      setCachedAudioUrl(audioUrl);
      await playDataUrl(audioUrl);
    } catch (err: unknown) {
      onCopySuccess(
        err instanceof Error
          ? err.message
          : "Không thể tạo giọng đọc Gemini TTS lúc này."
      );
    } finally {
      setIsLoadingSpeech(false);
    }
  };

  const handleToggleAiInsight = async () => {
    const nextOpen = !showAiInsight;
    setShowAiInsight(nextOpen);
    if (nextOpen && !aiInsight && !isLoadingInsight) {
      setIsLoadingInsight(true);
      setInsightError("");
      try {
        const res = await requestAiInsight(post);
        setAiInsight(res);
      } catch (err: unknown) {
        setInsightError(
          err instanceof Error ? err.message : "Không thể tải góc nhìn AI."
        );
      } finally {
        setIsLoadingInsight(false);
      }
    }
  };

  const postImages = getPostImages(post);
  const timeMeta = getTimeOfDayMeta(getEffectiveTimeOfDay(post));
  const displayIso = getDisplayDate(post);

  return (
    <article
      ref={cardRef}
      style={{ ["--reveal-index" as string]: revealIndex % 4 }}
      className={`lumina-reveal lumina-card-hover ${isVisible ? "is-visible" : ""} ${
        featured ? "lg:col-span-2 lg:grid lg:grid-cols-12 lg:items-stretch" : "flex flex-col"
      } bg-white border transition-shadow duration-300 hover:shadow-md ${
        isAdmin && isEditMode
          ? "border-[#8A6B49] ring-1 ring-[#8A6B49]/35"
          : "border-[#E2DDD5]"
      }`}
    >
      {/* Photo Column (full height in featured split layout) */}
      <div className={featured ? "lg:col-span-7 flex flex-col" : "w-full"}>
        {!featured && (
          <div className="px-4 sm:px-7 py-3 sm:py-4 border-b border-[#E2DDD5] flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-[0.12em] uppercase text-[#8C8275]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="text-[#1C1B19] font-medium">{post.context}</span>
              <span aria-hidden="true">·</span>
              <span>{timeMeta.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{post.style}</span>
              {post.locationLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="normal-case tracking-normal text-[12px]">
                    {post.locationLabel}
                  </span>
                </>
              )}
              {post.coordinates && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${post.coordinates.lat},${post.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={formatCoordinates(post.coordinates)}
                  aria-label={`Xem tọa độ ${formatCoordinates(post.coordinates)}`}
                  className="inline-flex items-center gap-1 text-[#8A6B49] hover:text-[#1C1B19] transition-colors"
                >
                  <MapPin className="w-3 h-3" />
                  <span className="tabular-nums text-[11px]">
                    {post.coordinates.lat.toFixed(2)}°, {post.coordinates.lng.toFixed(2)}°
                  </span>
                </a>
              )}
            </div>
            <time dateTime={displayIso} className="tabular-nums text-[11px]">
              {formatVietnameseDate(displayIso)}
            </time>
          </div>
        )}

        <InteractivePhoto
          src={postImages[0] || post.imageUrl}
          images={postImages}
          alt={post.caption}
          onOpenLightbox={(photoIdx) => onOpenLightbox(post, photoIdx ?? 0)}
          aspectClass={
            featured ? "aspect-[4/3] lg:aspect-auto lg:h-full lg:min-h-[430px]" : "aspect-[4/3]"
          }
        />
      </div>

      {/* Content Column */}
      <div
        className={
          featured
            ? "lg:col-span-5 flex flex-col justify-between lg:border-l lg:border-[#E2DDD5]"
            : "flex-1 flex flex-col justify-between"
        }
      >
        {featured && (
          <div className="px-4 sm:px-7 py-3 sm:py-4 border-b border-[#E2DDD5] flex flex-wrap items-center justify-between gap-2 text-[11px] tracking-[0.12em] uppercase text-[#8C8275]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="text-[#8A6B49] font-medium">Tiêu điểm</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#1C1B19] font-medium">{post.context}</span>
              <span aria-hidden="true">·</span>
              <span>{timeMeta.shortLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{post.style}</span>
              {post.locationLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="normal-case tracking-normal text-[12px]">
                    {post.locationLabel}
                  </span>
                </>
              )}
              {post.coordinates && (
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${post.coordinates.lat},${post.coordinates.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={formatCoordinates(post.coordinates)}
                  aria-label={`Xem tọa độ ${formatCoordinates(post.coordinates)}`}
                  className="inline-flex items-center gap-1 text-[#8A6B49] hover:text-[#1C1B19] transition-colors"
                >
                  <MapPin className="w-3 h-3" />
                  <span className="tabular-nums text-[11px]">
                    {post.coordinates.lat.toFixed(2)}°, {post.coordinates.lng.toFixed(2)}°
                  </span>
                </a>
              )}
            </div>
            <time dateTime={displayIso} className="tabular-nums text-[11px]">
              {formatVietnameseDate(displayIso)}
            </time>
          </div>
        )}

        {/* Caption */}
        <div className="px-4 sm:px-7 py-4 sm:py-6 flex-1 flex flex-col justify-center">
          <p
            className={`font-serif leading-[1.42] text-[#1C1B19] font-normal ${
              featured ? "text-[23px] sm:text-[30px]" : "text-[21px] sm:text-[26px]"
            }`}
          >
            “{post.caption}”
          </p>
        </div>

        {/* Action Bar (>= 44px touch targets, crisp single-row on 375px mobile) */}
        <div className="px-2 sm:px-5 py-1.5 sm:py-2 border-t border-[#E2DDD5] bg-[#FAF9F6] flex items-center justify-between gap-1">
          <div className="flex items-center gap-0.5 sm:gap-2">
            <button
              type="button"
              onClick={handleLikeClick}
              aria-pressed={post.isLiked}
              aria-label={post.isLiked ? "Bỏ thích" : "Thích bài đăng"}
              className={`relative min-h-[44px] min-w-[44px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 sm:gap-2 text-[12px] transition-colors cursor-pointer active:scale-95 ${
                post.isLiked
                  ? "text-[#8A6B49] font-medium"
                  : "text-[#8C8275] hover:text-[#1C1B19]"
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                {likeAnimating && (
                  <span
                    className="lumina-heart-ring"
                    aria-hidden="true"
                  />
                )}
                <Heart
                  className={`w-[18px] h-[18px] transition-transform ${
                    likeAnimating ? "lumina-pop-active" : ""
                  } ${post.isLiked ? "fill-[#8A6B49] text-[#8A6B49]" : ""}`}
                />
              </span>
              <span className="tabular-nums">{post.likes}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              aria-expanded={showComments}
              aria-label="Xem ghi chú"
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 sm:gap-2 text-[12px] transition-colors cursor-pointer active:scale-95 ${
                showComments
                  ? "text-[#1C1B19] font-medium"
                  : "text-[#8C8275] hover:text-[#1C1B19]"
              }`}
            >
              <MessageSquare className="w-[18px] h-[18px]" />
              <span className="tabular-nums">{displayedComments.length}</span>
            </button>

            <button
              type="button"
              onClick={handleSaveClick}
              aria-pressed={post.isSaved}
              aria-label={post.isSaved ? "Bỏ lưu yêu thích" : "Lưu yêu thích"}
              className={`min-h-[44px] min-w-[44px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 text-[11px] tracking-[0.12em] uppercase transition-colors cursor-pointer active:scale-95 ${
                post.isSaved
                  ? "text-[#8A6B49] font-medium"
                  : "text-[#8C8275] hover:text-[#1C1B19]"
              }`}
            >
              <Bookmark
                className={`w-[18px] h-[18px] transition-transform ${
                  saveAnimating ? "lumina-pop-active" : ""
                } ${post.isSaved ? "fill-[#8A6B49] text-[#8A6B49]" : ""}`}
              />
              <span className="hidden sm:inline">
                {post.isSaved ? "Đã lưu" : "Lưu"}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={handleToggleSpeech}
              disabled={isLoadingSpeech}
              aria-label={isPlayingSpeech ? "Dừng nghe đọc AI" : "Nghe đọc lời bình bằng giọng AI"}
              className={`min-h-[44px] min-w-[44px] px-2 sm:px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] tracking-[0.12em] uppercase transition-colors cursor-pointer active:scale-95 ${
                isPlayingSpeech
                  ? "text-[#8A6B49] font-medium"
                  : "text-[#8C8275] hover:text-[#1C1B19]"
              }`}
            >
              {isLoadingSpeech ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
              ) : isPlayingSpeech ? (
                <Square className="w-3.5 h-3.5 fill-[#8A6B49] text-[#8A6B49]" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {isLoadingSpeech ? "Đang tạo..." : isPlayingSpeech ? "Dừng" : "Nghe"}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleAiInsight}
              aria-expanded={showAiInsight}
              aria-label="Mở Góc nhìn AI"
              className={`min-h-[44px] min-w-[44px] px-2 sm:px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] tracking-[0.12em] uppercase transition-colors cursor-pointer active:scale-95 ${
                showAiInsight
                  ? "text-[#8A6B49] font-medium"
                  : "text-[#8C8275] hover:text-[#8A6B49]"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">Góc nhìn AI</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              aria-label="Sao chép caption và hashtag"
              className="min-h-[44px] min-w-[44px] px-2 sm:px-2.5 inline-flex items-center justify-center gap-1.5 text-[11px] tracking-[0.12em] uppercase text-[#8C8275] hover:text-[#1C1B19] transition-colors cursor-pointer active:scale-95"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#8A6B49]" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">
                {copied ? "Đã chép" : "Chép"}
              </span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onRequestEdit(post)}
                  aria-label="Chỉnh sửa bài đăng"
                  className="hidden sm:inline-flex min-h-[44px] px-2.5 items-center gap-1.5 text-[11px] tracking-[0.12em] uppercase text-[#8C8275] hover:text-[#8A6B49] transition-colors cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>Sửa</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRequestDelete(post)}
                  aria-label="Xóa bài đăng"
                  className="hidden sm:inline-flex min-h-[44px] min-w-[44px] items-center justify-center text-[#8C8275] hover:text-[#8B2E2E] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Dedicated 2-column Admin Bar on Mobile for 1-tap Edit & Delete */}
        {isAdmin && (
          <div className="sm:hidden grid grid-cols-2 border-t border-[#E2DDD5] bg-white divide-x divide-[#E2DDD5]">
            <button
              type="button"
              onClick={() => onRequestEdit(post)}
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-2 text-[11px] font-medium tracking-[0.12em] uppercase text-[#1C1B19] hover:text-[#8A6B49] active:bg-[#FAF9F6] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[#8A6B49]" />
              <span>Sửa bài</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(post)}
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-2 text-[11px] font-medium tracking-[0.12em] uppercase text-[#8B2E2E] active:bg-[#FAF9F6] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa bài</span>
            </button>
          </div>
        )}

        {/* Expandable Gemini AI Deep Insight Drawer */}
        {showAiInsight && (
          <div className="px-5 sm:px-7 py-5 border-t border-[#E2DDD5] bg-[#FAF9F6] space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] tracking-[0.16em] uppercase text-[#8A6B49] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Góc nhìn Giám tuyển · Gemini AI</span>
              </p>
              <button
                type="button"
                onClick={() => setShowAiInsight(false)}
                className="text-[11px] tracking-[0.12em] uppercase text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
              >
                Thu gọn
              </button>
            </div>

            {isLoadingInsight && (
              <div className="py-3 flex items-center gap-2 text-[13px] text-[#8C8275]">
                <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
                <span>Gemini đang đọc sâu câu chuyện bức ảnh...</span>
              </div>
            )}

            {insightError && !isLoadingInsight && (
              <p className="text-[13px] text-[#8B2E2E]">{insightError}</p>
            )}

            {aiInsight && !isLoadingInsight && (
              <div className="space-y-2.5 text-[13px] text-[#1C1B19]/90 leading-relaxed">
                <p className="font-serif text-[18px] text-[#1C1B19] leading-snug bg-white border border-[#E2DDD5] p-3.5">
                  {aiInsight.story}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-white border border-[#E2DDD5] p-3 space-y-1">
                    <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275] block">
                      Ghi chú nhiếp ảnh
                    </span>
                    <p className="text-[12px] text-[#1C1B19]">
                      {aiInsight.photographyNote}
                    </p>
                  </div>
                  <div className="bg-white border border-[#E2DDD5] p-3 space-y-1">
                    <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275] inline-flex items-center gap-1">
                      <Music2 className="w-3 h-3 text-[#8A6B49]" />
                      <span>Âm thanh đồng điệu</span>
                    </span>
                    <p className="text-[12px] text-[#1C1B19]">
                      {aiInsight.soundtrack}
                    </p>
                  </div>
                </div>
                <p className="text-[12px] text-[#8C8275] inline-flex items-start gap-1.5 pt-1">
                  <Camera className="w-3.5 h-3.5 text-[#8A6B49] shrink-0 mt-0.5" />
                  <span>Gợi ý khung tiếp nối: {aiInsight.promptSuggestion}</span>
                </p>
              </div>
            )}
          </div>
        )}

        {/* Expandable Comments / Author Notes Section */}
        {showComments && (
          <div className="px-5 sm:px-7 py-5 border-t border-[#E2DDD5] bg-white space-y-4">
            <p className="text-[11px] tracking-[0.16em] uppercase text-[#8C8275]">
              Ghi chú &amp; Bình luận ({displayedComments.length})
            </p>

            {isLoadingComments ? (
              <div className="py-3 flex items-center gap-2 text-[13px] text-[#8C8275]">
                <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
                <span>Đang tải ghi chú...</span>
              </div>
            ) : displayedComments.length === 0 ? (
              <p className="text-[13px] text-[#8C8275] italic">
                Chưa có ghi chú nào cho khoảnh khắc này.
              </p>
            ) : (
              <ul className="space-y-3">
                {displayedComments.map((cmt) => (
                  <li
                    key={cmt.id}
                    className="border-b border-[#F0ECE4] pb-3 last:border-b-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-[12px] font-medium text-[#1C1B19]">
                          {cmt.author}
                        </span>
                        <span className="text-[11px] text-[#8C8275] tabular-nums">
                          {formatVietnameseDate(cmt.createdAt)}
                        </span>
                      </div>
                      <p className="text-[14px] text-[#1C1B19]/90 leading-relaxed">
                        {cmt.content}
                      </p>
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveComment(cmt.id)}
                        aria-label="Xóa ghi chú này"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#8C8275] hover:text-[#8B2E2E] cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {isAdmin && (
              <form onSubmit={handleSubmitComment} className="space-y-2.5 pt-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    placeholder="Tên hiển thị (mặc định: Admin)"
                    className="min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                  />
                  <div className="sm:col-span-2 flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Thêm ghi chú biên tập cho bức ảnh..."
                      className="flex-1 min-w-0 min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                    />
                    <button
                      type="submit"
                      disabled={!commentText.trim() || isSubmittingComment}
                      className="min-h-[44px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[11px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                    >
                      {isSubmittingComment ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Gửi</span>
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </article>
  );
};

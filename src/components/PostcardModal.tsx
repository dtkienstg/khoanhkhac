import React, { useEffect, useRef, useState } from "react";
import { X, Download, Share2, Check, Loader2 } from "lucide-react";
import { getPostImages } from "../data/samplePosts";
import { MomentPost } from "../types";
import { formatCoordinates, getDisplayDate } from "../utils/locationAndTime";
import { formatVietnameseDate } from "../utils/storage";

interface PostcardModalProps {
  post: MomentPost | null;
  brandName: string;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type CardTemplate = "museum" | "polaroid" | "noir";

const TEMPLATES: { id: CardTemplate; name: string }[] = [
  { id: "museum", name: "Triển lãm Sáng" },
  { id: "polaroid", name: "Polaroid Cổ điển" },
  { id: "noir", name: "Phòng Tối Đêm" },
];

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 5);
}

export const PostcardModal: React.FC<PostcardModalProps> = ({
  post,
  brandName,
  onClose,
  onNotify,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [template, setTemplate] = useState<CardTemplate>("museum");
  const [showMeta, setShowMeta] = useState(true);
  const [isRendering, setIsRendering] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>("");
  const [renderError, setRenderError] = useState<string>("");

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

  useEffect(() => {
    if (!post) {
      setPreviewDataUrl("");
      return;
    }

    let cancelled = false;
    setIsRendering(true);
    setRenderError("");

    const drawPostcard = async () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = 1080;
      const H = 1350;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const palette =
        template === "noir"
          ? {
              bg: "#151412",
              card: "#1F1C18",
              border: "#3A332A",
              ink: "#F4EFE6",
              muted: "#A69B8D",
              accent: "#C89B6E",
            }
          : template === "polaroid"
            ? {
                bg: "#EAE4D8",
                card: "#FFFFFF",
                border: "#D8D0C3",
                ink: "#1C1B19",
                muted: "#7D7366",
                accent: "#8A6B49",
              }
            : {
                bg: "#F5F3EF",
                card: "#FFFFFF",
                border: "#DDD6CB",
                ink: "#1C1B19",
                muted: "#7A7063",
                accent: "#8A6B49",
              };

      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, W, H);

      const padOuter = template === "polaroid" ? 68 : 56;
      const cardX = padOuter;
      const cardY = padOuter;
      const cardW = W - padOuter * 2;
      const cardH = H - padOuter * 2;

      ctx.fillStyle = palette.card;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.strokeRect(cardX, cardY, cardW, cardH);

      const imgSrc = getPostImages(post)[0] || post.imageUrl;
      const imgPad = template === "polaroid" ? 42 : 44;
      const imgX = cardX + imgPad;
      const imgY = cardY + imgPad;
      const imgW = cardW - imgPad * 2;
      const imgH = template === "polaroid" ? 720 : 680;

      const loadImage = (src: string, useCors: boolean) =>
        new Promise<HTMLImageElement>((resolve, reject) => {
          const im = new Image();
          if (useCors) im.crossOrigin = "anonymous";
          im.onload = () => resolve(im);
          im.onerror = reject;
          im.src = src;
        });

      try {
        let img: HTMLImageElement;
        try {
          img = await loadImage(imgSrc, !imgSrc.startsWith("data:"));
        } catch {
          img = await loadImage(imgSrc, false);
        }

        if (cancelled) return;

        // Draw cover crop
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = imgW / imgH;
        let sx = 0;
        let sy = 0;
        let sw = img.naturalWidth;
        let sh = img.naturalHeight;

        if (imgAspect > boxAspect) {
          sw = img.naturalHeight * boxAspect;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / boxAspect;
          sy = (img.naturalHeight - sh) / 2;
        }

        ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
      } catch {
        if (!cancelled) {
          setRenderError(
            "Ảnh lưu từ nguồn ngoài không cho phép xuất trực tiếp. Hãy thử ảnh tải lên trực tiếp."
          );
        }
      }

      // Meta header line below photo
      let textY = imgY + imgH + 64;
      if (showMeta) {
        ctx.fillStyle = palette.accent;
        ctx.font = '600 22px "Inter", sans-serif';
        const dateStr = formatVietnameseDate(getDisplayDate(post));
        const metaTop = [post.context.toUpperCase(), post.style.toUpperCase(), dateStr]
          .filter(Boolean)
          .join("  ·  ");
        ctx.fillText(metaTop, imgX, textY);
        textY += 54;
      }

      // Main poetic quote caption
      ctx.fillStyle = palette.ink;
      ctx.font = 'italic 40px "Cormorant Garamond", Georgia, serif';
      const captionLines = wrapTextLines(ctx, `“${post.caption}”`, imgW);
      for (const line of captionLines) {
        ctx.fillText(line, imgX, textY);
        textY += 52;
      }

      // Bottom footer line on card
      const bottomY = cardY + cardH - 46;
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(imgX, bottomY - 40);
      ctx.lineTo(imgX + imgW, bottomY - 40);
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = '500 20px "Inter", sans-serif';
      const locLine = showMeta
        ? [
            post.locationLabel,
            post.coordinates ? formatCoordinates(post.coordinates) : "",
          ]
            .filter(Boolean)
            .join(" · ")
        : "";
      ctx.fillText(locLine || post.hashtags.slice(0, 3).join(" "), imgX, bottomY);

      ctx.fillStyle = palette.accent;
      ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
      const wm = brandName.toUpperCase();
      const wmWidth = ctx.measureText(wm).width;
      ctx.fillText(wm, imgX + imgW - wmWidth, bottomY);

      try {
        const url = canvas.toDataURL("image/png");
        if (!cancelled) setPreviewDataUrl(url);
      } catch {
        if (!cancelled) {
          setRenderError(
            "Trình duyệt hạn chế xuất ảnh từ tên miền ngoài do bảo mật CORS."
          );
        }
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    };

    void drawPostcard();
    return () => {
      cancelled = true;
    };
  }, [post, template, showMeta, brandName]);

  if (!post) return null;

  const handleDownload = () => {
    if (!previewDataUrl) return;
    const link = document.createElement("a");
    link.href = previewDataUrl;
    link.download = `lumina-thiep-${post.id}.png`;
    link.click();
    onNotify("Đã tải xuống bưu thiếp PNG chất lượng cao.");
  };

  const handleNativeShare = async () => {
    if (!previewDataUrl) return;
    try {
      const resp = await fetch(previewDataUrl);
      const blob = await resp.blob();
      const file = new File([blob], `lumina-${post.id}.png`, {
        type: "image/png",
      });
      if (
        navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          title: `${brandName} · Khoảnh khắc`,
          text: post.caption,
          files: [file],
        });
        return;
      }
      handleDownload();
    } catch {
      handleDownload();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="postcard-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <canvas ref={canvasRef} className="hidden" />
      <div className="lumina-modal-panel w-full max-w-2xl max-h-[92dvh] bg-[var(--lumina-surface)] text-[var(--lumina-ink)] border border-[var(--lumina-border)] rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden">
        <div className="sm:hidden w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto mt-2.5 shrink-0" />

        <div className="px-5 py-3.5 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] flex items-center justify-between gap-3 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-accent)]">
              Xưởng In Thiệp · Lumina
            </p>
            <h2
              id="postcard-modal-title"
              className="font-serif text-[24px] font-normal leading-tight"
            >
              Tạo Bưu thiếp Khoảnh khắc
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xưởng tạo thiệp"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Template Selector */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {TEMPLATES.map((t) => {
                const active = template === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTemplate(t.id)}
                    className={`min-h-[40px] px-3.5 text-[11px] font-medium tracking-[0.12em] uppercase border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      active
                        ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                        : "bg-[var(--lumina-surface-alt)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{t.name}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowMeta((v) => !v)}
              className="min-h-[40px] px-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] text-[11px] tracking-[0.1em] uppercase cursor-pointer"
            >
              {showMeta ? "Đang hiện ngày & nơi chốn" : "Ẩn ngày & nơi chốn"}
            </button>
          </div>

          {/* Live Postcard Preview */}
          <div className="bg-[var(--lumina-surface-muted)] border border-[var(--lumina-border)] p-4 flex items-center justify-center min-h-[280px]">
            {isRendering ? (
              <div className="flex items-center gap-2 text-[13px] text-[var(--lumina-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--lumina-accent)]" />
                <span>Đang dàn trang bưu thiếp độ nét cao...</span>
              </div>
            ) : renderError ? (
              <p className="text-[13px] text-[#8B2E2E] text-center max-w-sm">
                {renderError}
              </p>
            ) : previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Xem trước bưu thiếp"
                className="max-h-[48dvh] w-auto shadow-lg border border-black/10"
              />
            ) : null}
          </div>
        </div>

        <div className="shrink-0 px-5 py-3.5 border-t border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] pb-safe flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={handleNativeShare}
            disabled={!previewDataUrl || isRendering}
            className="min-h-[44px] px-4 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] disabled:opacity-45 text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[var(--lumina-accent)]" />
            <span>Chia sẻ</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!previewDataUrl || isRendering}
            className="flex-1 sm:flex-none min-h-[44px] px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] disabled:opacity-45 text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Tải thiệp PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};

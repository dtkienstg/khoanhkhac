import React, { useEffect } from "react";
import { X } from "lucide-react";

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  captionPreview: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  captionPreview,
  onCancel,
  onConfirm,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-md bg-[var(--lumina-surface)] border border-[var(--lumina-border)] rounded-t-2xl sm:rounded-none p-5 sm:p-7 pb-safe">
        <div className="sm:hidden w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto -mt-1.5 mb-3" />
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-muted)] mb-1">
              Xác nhận thao tác
            </p>
            <h2
              id="delete-modal-title"
              className="font-serif text-[26px] font-normal text-[var(--lumina-ink)] leading-tight"
            >
              Xóa khoảnh khắc này?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[14px] text-[var(--lumina-muted)] leading-relaxed mb-4">
          Bài đăng sẽ bị xóa khỏi nhật ký lưu trữ và không thể khôi phục lại.
        </p>

        {captionPreview && (
          <blockquote className="border border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] p-3.5 mb-6 font-serif italic text-[17px] text-[var(--lumina-ink)] line-clamp-2">
            “{captionPreview}”
          </blockquote>
        )}

        <div className="flex items-center justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 sm:flex-none min-h-[44px] px-5 border border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 sm:flex-none min-h-[44px] px-5 bg-[#8B2E2E] hover:bg-[#6F2222] text-white text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer active:scale-95"
          >
            Xóa bài đăng
          </button>
        </div>
      </div>
    </div>
  );
};

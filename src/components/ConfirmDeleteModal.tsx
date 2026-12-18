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
      className="fixed inset-0 z-50 bg-[#1C1B19]/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-md bg-white border border-[#E2DDD5] rounded-t-2xl sm:rounded-none p-5 sm:p-7 pb-safe">
        <div className="sm:hidden w-10 h-1 bg-[#E2DDD5] rounded-full mx-auto -mt-1.5 mb-3" />
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275] mb-1">
              Xác nhận thao tác
            </p>
            <h2
              id="delete-modal-title"
              className="font-serif text-[26px] font-normal text-[#1C1B19] leading-tight"
            >
              Xóa khoảnh khắc này?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-[14px] text-[#8C8275] leading-relaxed mb-4">
          Bài đăng sẽ bị xóa khỏi nhật ký lưu trữ và không thể khôi phục lại.
        </p>

        {captionPreview && (
          <blockquote className="border border-[#E2DDD5] bg-[#FAF9F6] p-3.5 mb-6 font-serif italic text-[17px] text-[#1C1B19] line-clamp-2">
            “{captionPreview}”
          </blockquote>
        )}

        <div className="flex items-center justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 sm:flex-none min-h-[44px] px-5 border border-[#E2DDD5] text-[#1C1B19] hover:border-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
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

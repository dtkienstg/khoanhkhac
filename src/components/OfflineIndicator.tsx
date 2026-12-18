import React from "react";
import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] md:bottom-6 left-4 z-40 bg-[#1C1B19] text-[#F5F3EF] border border-[#8A6B49] px-3.5 py-2 text-[11px] tracking-[0.04em] inline-flex items-center gap-2 shadow-lg max-w-[calc(100vw-2rem)]"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#C89B6E] shrink-0" />
      <span>Chế độ ngoại tuyến — Đang hiển thị dữ liệu đã lưu trên máy.</span>
    </div>
  );
};

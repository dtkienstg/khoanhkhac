import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "Đã xảy ra lỗi không mong muốn.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F3EF] text-[#1C1B19] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2DDD5] p-8 space-y-4">
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C8275]">
              Thông báo hệ thống
            </p>
            <h1 className="font-serif text-[30px] leading-tight">
              Không thể tải dữ liệu nhật ký
            </h1>
            <p className="text-[14px] text-[#8C8275] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] tracking-[0.16em] uppercase transition-colors cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

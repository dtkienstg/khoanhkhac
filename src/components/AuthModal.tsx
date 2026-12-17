import React, { useEffect, useState } from "react";
import { X, Lock, ShieldCheck, AlertCircle, Loader2, Cloud } from "lucide-react";
import { signInWithPopup, signOut, User } from "firebase/auth";
import { ADMIN_EMAIL, auth, googleProvider } from "../firebase";

interface AuthModalProps {
  isOpen: boolean;
  adminToken: string | null;
  adminUsername: string | null;
  firebaseUser: User | null;
  onClose: () => void;
  onAdminAuthenticated: (token: string, username: string) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  adminToken,
  adminUsername,
  firebaseUser,
  onClose,
  onAdminAuthenticated,
  onLogout,
}) => {
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [expectedUsername, setExpectedUsername] = useState("admin");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConnectingFirebase, setIsConnectingFirebase] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    setErrorMessage("");
    setPassword("");
    setConfirmPassword("");
    setIsLoadingStatus(true);

    fetch("/api/auth/status", {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    })
      .then((res) => res.json())
      .then(
        (data: {
          requiresSetup?: boolean;
          expectedUsername?: string;
        }) => {
          setRequiresSetup(Boolean(data.requiresSetup));
          const expUser = data.expectedUsername || "admin";
          setExpectedUsername(expUser);
          setUsername(expUser);
        }
      )
      .catch(() => {
        setErrorMessage("Không thể kiểm tra trạng thái xác thực máy chủ.");
      })
      .finally(() => setIsLoadingStatus(false));

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, adminToken, onClose]);

  if (!isOpen) return null;

  const isFirebaseAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === ADMIN_EMAIL;

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (requiresSetup) {
      if (password.length < 6) {
        setErrorMessage("Mật khẩu thiết lập lần đầu cần tối thiểu 6 ký tự.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage("Xác nhận mật khẩu chưa khớp.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const endpoint = requiresSetup ? "/api/auth/setup" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });

      const data = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
        requiresSetup?: boolean;
      };

      if (!res.ok || !data.token) {
        if (data.requiresSetup) {
          setRequiresSetup(true);
        }
        throw new Error(data.error || "Đăng nhập không thành công.");
      }

      onAdminAuthenticated(data.token, data.username || expectedUsername);
      setPassword("");
      setConfirmPassword("");
      setRequiresSetup(false);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Lỗi đăng nhập quản trị."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConnectFirebase = async () => {
    setErrorMessage("");
    setIsConnectingFirebase(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        setErrorMessage(
          `Tài khoản Google (${cred.user.email}) không trùng với email quản trị (${ADMIN_EMAIL}).`
        );
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Không thể kết nối phiên Firebase Google."
      );
    } finally {
      setIsConnectingFirebase(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1B19]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-[#E2DDD5] overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275] mb-1">
              Quyền quản trị · Lumina
            </p>
            <h2
              id="auth-modal-title"
              className="font-serif text-[28px] text-[#1C1B19] leading-tight font-normal"
            >
              {adminToken ? "Phiên quản trị viên" : "Đăng nhập Admin"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đăng nhập"
            className="min-h-[44px] min-w-[44px] -mt-1 -mr-2 flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {isLoadingStatus ? (
            <div className="py-8 flex items-center justify-center gap-2.5 text-[13px] text-[#8C8275]">
              <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
              <span>Đang kiểm tra trạng thái xác thực...</span>
            </div>
          ) : adminToken ? (
            <div className="space-y-5">
              <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#1C1B19] text-[13px] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#8A6B49]" />
                  <span>Đã xác thực tài khoản: {adminUsername || "admin"}</span>
                </div>
                <p className="text-[12px] text-[#8C8275] leading-relaxed">
                  Bạn có quyền đăng ảnh mới, chỉnh sửa lời bình và xóa khoảnh khắc.
                </p>
              </div>

              {/* Firebase Cloud Sync Status */}
              <div className="border border-[#E2DDD5] p-4 space-y-3">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[#1C1B19]">
                  <Cloud className="w-4 h-4 text-[#8A6B49]" />
                  <span>Đồng bộ Firebase Firestore &amp; Storage</span>
                </div>

                {isFirebaseAdmin ? (
                  <p className="text-[12px] text-[#8C8275] leading-relaxed">
                    Đã kết nối phiên đám mây với{" "}
                    <strong className="text-[#1C1B19]">{firebaseUser?.email}</strong>. Mọi
                    thay đổi được lưu trực tiếp lên Firestore &amp; Firebase Storage.
                  </p>
                ) : (
                  <>
                    <p className="text-[12px] text-[#8C8275] leading-relaxed">
                      Kết nối Google Firebase ({ADMIN_EMAIL}) để đồng bộ dữ liệu và tải ảnh
                      trực tiếp lên Firebase Storage.
                    </p>
                    <button
                      type="button"
                      onClick={handleConnectFirebase}
                      disabled={isConnectingFirebase}
                      className="w-full min-h-[44px] px-4 bg-[#8A6B49] hover:bg-[#73583B] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {isConnectingFirebase ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Cloud className="w-4 h-4" />
                      )}
                      <span>Kết nối Firebase Cloud</span>
                    </button>
                  </>
                )}
              </div>

              {errorMessage && (
                <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={onLogout}
                  className="min-h-[44px] px-5 border border-[#8B2E2E]/40 text-[#8B2E2E] hover:bg-[#8B2E2E] hover:text-white text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
                >
                  Đăng xuất
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
                >
                  Hoàn tất
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitCredentials} className="space-y-4">
              <p className="text-[13px] text-[#8C8275] leading-relaxed">
                {requiresSetup
                  ? "Môi trường hiện chưa đặt biến ADMIN_PASSWORD. Hãy thiết lập mật khẩu Admin lần đầu để mở khóa quyền chỉnh sửa."
                  : "Khách truy cập chỉ có quyền xem. Đăng nhập tài khoản Admin để đăng ảnh, chỉnh sửa và đồng bộ dữ liệu."}
              </p>

              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                >
                  {requiresSetup ? "Tạo mật khẩu Admin" : "Mật khẩu"}
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete={requiresSetup ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Nhập mật khẩu quản trị..."
                  className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                />
              </div>

              {requiresSetup && (
                <div>
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                  >
                    Xác nhận mật khẩu
                  </label>
                  <input
                    id="admin-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Nhập lại mật khẩu..."
                    className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                  />
                </div>
              )}

              {errorMessage && (
                <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-5 border border-[#E2DDD5] text-[#1C1B19] hover:border-[#1C1B19] text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  <span>{requiresSetup ? "Thiết lập & Đăng nhập" : "Đăng nhập"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

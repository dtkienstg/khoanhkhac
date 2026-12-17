import React, { useEffect, useState } from "react";
import {
  X,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import {
  EmailAuthProvider,
  linkWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from "firebase/auth";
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
  const [serverAvailable, setServerAvailable] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [expectedUsername, setExpectedUsername] = useState("admin");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [linkPassword, setLinkPassword] = useState("");
  const [linkNotice, setLinkNotice] = useState("");
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const isFirebaseAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === ADMIN_EMAIL;
  const isAuthenticated = Boolean(adminToken) || isFirebaseAdmin;

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    setErrorMessage("");
    setLinkNotice("");
    setPassword("");
    setConfirmPassword("");
    setLinkPassword("");
    setIsLoadingStatus(true);

    fetch("/api/auth/status", {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    })
      .then(async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("application/json")) {
          throw new Error("static-host");
        }
        return res.json();
      })
      .then(
        (data: {
          requiresSetup?: boolean;
          expectedUsername?: string;
        }) => {
          setServerAvailable(true);
          setRequiresSetup(Boolean(data.requiresSetup));
          const expUser = data.expectedUsername || "admin";
          setExpectedUsername(expUser);
          setUsername(expUser);
        }
      )
      .catch(() => {
        // Static hosting (e.g. GitHub Pages): authenticate directly via Firebase
        setServerAvailable(false);
        setRequiresSetup(false);
      })
      .finally(() => setIsLoadingStatus(false));

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, adminToken, onClose]);

  if (!isOpen) return null;

  const tryFirebaseEmailLogin = async (
    loginInput: string,
    pass: string
  ): Promise<boolean> => {
    const targetEmail = loginInput.includes("@")
      ? loginInput.trim()
      : ADMIN_EMAIL;
    try {
      const cred = await signInWithEmailAndPassword(auth, targetEmail, pass);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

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
      let loggedServerToken: string | null = null;
      let loggedServerUser = expectedUsername;

      if (serverAvailable) {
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
          // Try Firebase email/password fallback in case user configured it in Firebase Console
          const fbOk = await tryFirebaseEmailLogin(username, password);
          if (!fbOk) {
            throw new Error(data.error || "Tên đăng nhập hoặc mật khẩu chưa đúng.");
          }
        } else {
          loggedServerToken = data.token;
          loggedServerUser = data.username || expectedUsername;
        }
      } else {
        // Static hosting mode (GitHub Pages): sign in via Firebase Email/Password
        const fbOk = await tryFirebaseEmailLogin(username, password);
        if (!fbOk) {
          throw new Error(
            "Trên GitHub Pages tĩnh, hãy nhấn nút 'Đăng nhập bằng Google' bên dưới hoặc bật Email/Mật khẩu trong Firebase Console."
          );
        }
      }

      // Silently also sign into Firebase Auth if Email/Password matches in Firebase Console
      if (!isFirebaseAdmin) {
        await tryFirebaseEmailLogin(username, password);
      }

      if (loggedServerToken) {
        onAdminAuthenticated(loggedServerToken, loggedServerUser);
      } else {
        onClose();
      }
      setPassword("");
      setConfirmPassword("");
      setRequiresSetup(false);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Đăng nhập không thành công."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleAdminSignIn = async () => {
    setErrorMessage("");
    setIsGoogleLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        setErrorMessage(
          `Tài khoản Google (${cred.user.email}) không có quyền quản trị (${ADMIN_EMAIL}).`
        );
        return;
      }
      onClose();
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Không thể đăng nhập bằng Google Firebase."
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleLinkPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || linkPassword.length < 6) {
      setErrorMessage("Mật khẩu liên kết cần tối thiểu 6 ký tự.");
      return;
    }
    setErrorMessage("");
    setLinkNotice("");
    setIsLinkingPassword(true);
    try {
      const credential = EmailAuthProvider.credential(ADMIN_EMAIL, linkPassword);
      await linkWithCredential(firebaseUser, credential);
      setLinkPassword("");
      setLinkNotice(
        "Đã liên kết mật khẩu! Từ nay bạn có thể đăng nhập bằng mật khẩu trực tiếp trên mọi thiết bị."
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("auth/operation-not-allowed")) {
        setErrorMessage(
          "Hãy bật nhà cung cấp Email/Password trong Firebase Console > Authentication > Sign-in method để dùng tính năng đăng nhập không cần Google popup."
        );
      } else if (msg.includes("auth/provider-already-linked")) {
        setLinkNotice("Tài khoản đã được liên kết mật khẩu trước đó.");
      } else {
        setErrorMessage(msg || "Không thể liên kết mật khẩu.");
      }
    } finally {
      setIsLinkingPassword(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1B19]/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-md bg-white border border-[#E2DDD5] overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275] mb-1">
              Quản trị · Đồng bộ đa thiết bị
            </p>
            <h2
              id="auth-modal-title"
              className="font-serif text-[28px] text-[#1C1B19] leading-tight font-normal"
            >
              {isAuthenticated ? "Tài khoản quản trị" : "Đăng nhập Admin"}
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

        <div className="p-6 space-y-5 overflow-y-auto pb-safe">
          {isLoadingStatus ? (
            <div className="py-8 flex items-center justify-center gap-2.5 text-[13px] text-[#8C8275]">
              <Loader2 className="w-4 h-4 animate-spin text-[#8A6B49]" />
              <span>Đang kiểm tra phiên quản trị...</span>
            </div>
          ) : isAuthenticated ? (
            <div className="space-y-4">
              <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#1C1B19] text-[13px] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#8A6B49]" />
                  <span>
                    Đã đăng nhập:{" "}
                    {isFirebaseAdmin
                      ? firebaseUser?.email
                      : adminUsername || "admin"}
                  </span>
                </div>
                <p className="text-[12px] text-[#8C8275] leading-relaxed">
                  {isFirebaseAdmin
                    ? "Phiên Firebase đang đồng bộ trực tiếp trên mọi thiết bị. Bạn có thể đăng ảnh, sửa bài và sửa toàn bộ nội dung trang web."
                    : "Bạn đang bật quyền quản trị máy chủ. Nhấn xác thực Firebase bên dưới 1 lần để đồng bộ bài viết sang thiết bị khác."}
                </p>
              </div>

              {!isFirebaseAdmin ? (
                <button
                  type="button"
                  onClick={handleGoogleAdminSignIn}
                  disabled={isGoogleLoading}
                  className="w-full min-h-[44px] px-4 bg-[#8A6B49] hover:bg-[#73583B] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Xác thực ghi Firebase ({ADMIN_EMAIL})</span>
                </button>
              ) : (
                <form
                  onSubmit={handleLinkPassword}
                  className="border border-[#E2DDD5] p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-[12px] font-medium text-[#1C1B19]">
                    <KeyRound className="w-4 h-4 text-[#8A6B49]" />
                    <span>Liên kết mật khẩu đăng nhập nhanh (tùy chọn)</span>
                  </div>
                  <p className="text-[12px] text-[#8C8275] leading-relaxed">
                    Sau khi bật Email/Password trong Firebase Console, liên kết mật khẩu
                    một lần để các thiết bị khác đăng nhập bằng{" "}
                    <strong className="text-[#1C1B19]">admin</strong> mà không cần
                    popup Google.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={linkPassword}
                      onChange={(e) => setLinkPassword(e.target.value)}
                      placeholder="Nhập mật khẩu liên kết..."
                      className="flex-1 min-w-0 min-h-[44px] px-3 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                    />
                    <button
                      type="submit"
                      disabled={isLinkingPassword || linkPassword.length < 6}
                      className="min-h-[42px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[10px] tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer"
                    >
                      {isLinkingPassword ? "Đang lưu..." : "Liên kết"}
                    </button>
                  </div>
                  {linkNotice && (
                    <p className="text-[12px] text-[#8A6B49]">{linkNotice}</p>
                  )}
                </form>
              )}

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
            <div className="space-y-5">
              {/* Primary 1-Click Google Firebase Auth (works everywhere, persists across reloads & GitHub Pages) */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleAdminSignIn}
                  disabled={isGoogleLoading}
                  className="w-full min-h-[46px] px-5 bg-[#8A6B49] hover:bg-[#73583B] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>Đăng nhập nhanh Admin (Google)</span>
                </button>
                <p className="text-[11px] text-[#8C8275] text-center">
                  Tự động ghi nhớ phiên và đồng bộ trực tiếp qua Firebase trên mọi thiết bị.
                </p>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#E2DDD5] w-full" />
                <span className="bg-white px-3 text-[10px] tracking-[0.16em] uppercase text-[#8C8275] shrink-0">
                  Hoặc dùng mật khẩu
                </span>
                <div className="border-t border-[#E2DDD5] w-full" />
              </div>

              <form onSubmit={handleSubmitCredentials} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                  >
                    Tên đăng nhập hoặc Email Admin
                  </label>
                  <input
                    id="admin-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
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
                    autoComplete={
                      requiresSetup ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="Nhập mật khẩu quản trị..."
                    className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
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
                      className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                    />
                  </div>
                )}

                {errorMessage && (
                  <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="pt-1 flex items-center justify-end gap-3">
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
                    <span>
                      {requiresSetup ? "Thiết lập & Đăng nhập" : "Đăng nhập"}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

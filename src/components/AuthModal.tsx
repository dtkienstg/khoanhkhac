import React, { useEffect, useState } from "react";
import {
  X,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  CheckCircle2,
  KeyRound,
  ExternalLink,
  Mail,
} from "lucide-react";
import {
  EmailAuthProvider,
  linkWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  User,
} from "firebase/auth";
import {
  ADMIN_EMAIL,
  auth,
  FIREBASE_PROJECT_ID,
  googleProvider,
} from "../firebase";

interface AuthModalProps {
  isOpen: boolean;
  adminToken: string | null;
  adminUsername: string | null;
  firebaseUser: User | null;
  onClose: () => void;
  onAdminAuthenticated: (token: string, username: string) => void;
  onLogout: () => void;
}

interface FirebaseEmailLoginResult {
  ok: boolean;
  code?: string;
  needsVerification?: boolean;
  errorMessage?: string;
}

function getFirebaseErrorCode(err: unknown): string {
  if (typeof err === "object" && err !== null && "code" in err) {
    const code = (err as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  const msg = err instanceof Error ? err.message : String(err || "");
  if (msg.includes("PASSWORD_LOGIN_DISABLED")) return "auth/operation-not-allowed";
  const match = /\((auth\/[a-z0-9-]+)\)/i.exec(msg);
  return match ? match[1] : "";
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
  const [linkConfirmPassword, setLinkConfirmPassword] = useState("");
  const [linkNotice, setLinkNotice] = useState("");
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetNotice, setResetNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [showConsoleProvidersHelp, setShowConsoleProvidersHelp] = useState(false);
  const [showCredentialRecoveryActions, setShowCredentialRecoveryActions] =
    useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState("");

  const isFirebaseAdmin =
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === ADMIN_EMAIL;
  const hasPasswordLinked = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === "password")
  );
  const isAuthenticated = Boolean(adminToken) || isFirebaseAdmin;

  const providersConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`;
  const authSettingsConsoleUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    setErrorMessage("");
    setLinkNotice("");
    setResetNotice("");
    setPassword("");
    setConfirmPassword("");
    setLinkPassword("");
    setLinkConfirmPassword("");
    setShowConsoleProvidersHelp(false);
    setShowCredentialRecoveryActions(false);
    setUnauthorizedHost("");
    setIsLoadingStatus(true);

    fetch("/api/auth/status", {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    })
      .then(async (res) => {
        const ct = res.headers.get("content-type") || "";
        if (!res.ok || !ct.includes("application/json")) {
          throw new Error("no-api-server");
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
  ): Promise<FirebaseEmailLoginResult> => {
    const trimmed = loginInput.trim();
    const lower = trimmed.toLowerCase();
    const isAdminAlias =
      lower === "admin" ||
      lower === expectedUsername.toLowerCase() ||
      lower === ADMIN_EMAIL.toLowerCase();

    if (!isAdminAlias) {
      return {
        ok: false,
        code: "auth/not-admin-username",
        errorMessage: `Tài khoản "${trimmed}" không phải quản trị viên. Hãy nhập "admin" hoặc "${ADMIN_EMAIL}".`,
      };
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, pass);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        return {
          ok: false,
          code: "auth/unauthorized-email",
          errorMessage: "Tài khoản này không có quyền quản trị.",
        };
      }

      if (!cred.user.emailVerified) {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Ignore rate limit if verification email was already sent recently
        }
        await signOut(auth);
        return {
          ok: false,
          needsVerification: true,
          code: "auth/email-not-verified",
          errorMessage: `Đã gửi email xác minh đến ${ADMIN_EMAIL}. Hãy bấm vào liên kết trong hộp thư Gmail một lần rồi đăng nhập lại (hoặc đăng nhập nhanh bằng Google ngay phía trên).`,
        };
      }

      return { ok: true };
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (code === "auth/operation-not-allowed") {
        return {
          ok: false,
          code,
          errorMessage:
            "Đăng nhập bằng mật khẩu chưa được bật trong Firebase Authentication của dự án. Hãy bấm 'Đăng nhập nhanh Admin (Google)' ở trên, hoặc bật Email/Password 1 lần trong Firebase Console.",
        };
      }
      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found"
      ) {
        return {
          ok: false,
          code,
          errorMessage:
            "Tài khoản admin hiện chưa được liên kết mật khẩu này trên Firebase (hoặc mật khẩu chưa đúng). Hãy bấm nút bên dưới để đăng nhập Google và lưu mật khẩu 1 lần, hoặc gửi email đặt mật khẩu về Gmail Admin.",
        };
      }
      if (code === "auth/too-many-requests") {
        return {
          ok: false,
          code,
          errorMessage:
            "Bạn đã thử quá nhiều lần. Vui lòng đợi ít phút hoặc dùng nút Đăng nhập bằng Google ở trên.",
        };
      }
      if (code === "auth/network-request-failed") {
        return {
          ok: false,
          code,
          errorMessage:
            "Không thể kết nối máy chủ Firebase. Vui lòng kiểm tra kết nối mạng và thử lại.",
        };
      }
      return {
        ok: false,
        code,
        errorMessage:
          err instanceof Error
            ? err.message
            : "Không thể đăng nhập bằng mật khẩu lúc này.",
      };
    }
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");
    setResetNotice("");
    setShowConsoleProvidersHelp(false);
    setShowCredentialRecoveryActions(false);
    setUnauthorizedHost("");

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
          const fbRes = await tryFirebaseEmailLogin(username, password);
          if (!fbRes.ok) {
            if (fbRes.code === "auth/operation-not-allowed") {
              setShowConsoleProvidersHelp(true);
            }
            if (
              fbRes.code === "auth/invalid-credential" ||
              fbRes.code === "auth/wrong-password" ||
              fbRes.code === "auth/user-not-found"
            ) {
              setShowCredentialRecoveryActions(true);
            }
            throw new Error(
              fbRes.errorMessage ||
                data.error ||
                "Tên đăng nhập hoặc mật khẩu chưa đúng."
            );
          }
        } else {
          loggedServerToken = data.token;
          loggedServerUser = data.username || expectedUsername;
        }
      } else {
        const fbRes = await tryFirebaseEmailLogin(username, password);
        if (!fbRes.ok) {
          if (fbRes.code === "auth/operation-not-allowed") {
            setShowConsoleProvidersHelp(true);
          }
          if (
            fbRes.code === "auth/invalid-credential" ||
            fbRes.code === "auth/wrong-password" ||
            fbRes.code === "auth/user-not-found"
          ) {
            setShowCredentialRecoveryActions(true);
          }
          throw new Error(
            fbRes.errorMessage ||
              "Không thể đăng nhập bằng tài khoản admin lúc này."
          );
        }
      }

      if (loggedServerToken && !isFirebaseAdmin) {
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

  const handleGoogleAdminSignIn = async (forceRedirect = false) => {
    setErrorMessage("");
    setResetNotice("");
    setShowConsoleProvidersHelp(false);
    setShowCredentialRecoveryActions(false);
    setUnauthorizedHost("");
    setIsGoogleLoading(true);
    try {
      if (forceRedirect) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        setErrorMessage(
          `Tài khoản Google (${cred.user.email}) không có quyền quản trị (${ADMIN_EMAIL}).`
        );
        return;
      }

      const passwordLinked = Boolean(
        cred.user.providerData?.some((p) => p.providerId === "password")
      );
      if (!passwordLinked) {
        setLinkNotice(
          "Đăng nhập Google thành công! Hãy nhập và lưu mật khẩu bên dưới 1 lần để sau này đăng nhập bằng tài khoản admin trên mọi thiết bị."
        );
        return;
      }

      onClose();
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr: unknown) {
          setErrorMessage(
            redirectErr instanceof Error
              ? redirectErr.message
              : "Trình duyệt chặn cửa sổ đăng nhập Google."
          );
        }
      } else if (code === "auth/unauthorized-domain") {
        const host = window.location.hostname;
        setUnauthorizedHost(host);
        setErrorMessage(
          `Tên miền "${host}" chưa được cấp phép đăng nhập Google trong Firebase Console.`
        );
      } else if (
        code === "auth/popup-closed-by-user" ||
        code === "auth/cancelled-popup-request"
      ) {
        setErrorMessage(
          "Cửa sổ đăng nhập Google đã đóng. Nếu dùng điện thoại, hãy thử 'Chuyển hướng Google' bên dưới."
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Không thể đăng nhập bằng Google Firebase."
        );
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSendPasswordReset = async () => {
    setErrorMessage("");
    setResetNotice("");
    setIsSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, ADMIN_EMAIL);
      setResetNotice(
        `Đã gửi email đặt mật khẩu tới ${ADMIN_EMAIL}. Hãy mở Gmail, bấm vào đường dẫn và nhập mật khẩu mới (ví dụ mật khẩu quản trị của bạn) — sau đó bạn có thể đăng nhập bằng "admin" trên mọi thiết bị.`
      );
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (code === "auth/user-not-found") {
        setErrorMessage(
          `Tài khoản ${ADMIN_EMAIL} chưa từng đăng nhập Firebase lần nào. Hãy bấm nút "Đăng nhập nhanh Admin (Google)" một lần trước để kích hoạt.`
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Không thể gửi email đặt lại mật khẩu lúc này."
        );
      }
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleSaveAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || linkPassword.length < 6) {
      setErrorMessage("Mật khẩu cần tối thiểu 6 ký tự.");
      return;
    }
    if (linkPassword !== linkConfirmPassword) {
      setErrorMessage("Xác nhận mật khẩu chưa khớp.");
      return;
    }
    setErrorMessage("");
    setLinkNotice("");
    setShowConsoleProvidersHelp(false);
    setIsLinkingPassword(true);
    try {
      if (hasPasswordLinked) {
        await updatePassword(firebaseUser, linkPassword);
        setLinkNotice(
          "Đã cập nhật mật khẩu mới cho tài khoản admin! Từ nay bạn dùng tài khoản admin + mật khẩu này trên mọi thiết bị."
        );
      } else {
        const credential = EmailAuthProvider.credential(ADMIN_EMAIL, linkPassword);
        await linkWithCredential(firebaseUser, credential);
        setLinkNotice(
          "Đã lưu mật khẩu cho tài khoản admin thành công! Từ nay bạn có thể đăng nhập bằng tài khoản admin + mật khẩu này trên mọi thiết bị."
        );
      }
      setLinkPassword("");
      setLinkConfirmPassword("");
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (code === "auth/operation-not-allowed") {
        setShowConsoleProvidersHelp(true);
        setErrorMessage(
          "Cần bật nhà cung cấp Email/Password trong Firebase Console (1 lần) trước khi lưu mật khẩu."
        );
      } else if (code === "auth/provider-already-linked") {
        try {
          await updatePassword(firebaseUser, linkPassword);
          setLinkPassword("");
          setLinkConfirmPassword("");
          setLinkNotice(
            "Đã cập nhật mật khẩu cho tài khoản admin thành công trên mọi thiết bị."
          );
        } catch (updateErr: unknown) {
          setErrorMessage(
            updateErr instanceof Error
              ? updateErr.message
              : "Không thể cập nhật mật khẩu."
          );
        }
      } else if (code === "auth/requires-recent-login") {
        setErrorMessage(
          "Vì lý do bảo mật, hãy đăng xuất rồi đăng nhập lại bằng Google trước khi đặt/đổi mật khẩu."
        );
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Không thể lưu mật khẩu."
        );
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
                    : "Bạn đang bật quyền quản trị máy chủ. Nhấn xác thực Firebase bên dưới 1 lần để đồng bộ bài viết và mật khẩu admin sang thiết bị khác."}
                </p>
              </div>

              {!isFirebaseAdmin ? (
                <button
                  type="button"
                  onClick={() => handleGoogleAdminSignIn(false)}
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
                  onSubmit={handleSaveAdminPassword}
                  className={`border p-4 space-y-3 ${
                    hasPasswordLinked
                      ? "border-[#E2DDD5]"
                      : "border-[#8A6B49] bg-[#FAF9F6]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[12px] font-medium text-[#1C1B19]">
                      <KeyRound className="w-4 h-4 text-[#8A6B49]" />
                      <span>
                        {hasPasswordLinked
                          ? "Đổi mật khẩu đăng nhập “admin”"
                          : "Đặt mật khẩu cho tài khoản “admin”"}
                      </span>
                    </div>
                    {hasPasswordLinked && (
                      <span className="text-[10px] tracking-[0.12em] uppercase text-[#8A6B49] font-medium">
                        Đã đồng bộ
                      </span>
                    )}
                  </div>
                  <p className="text-[12px] text-[#8C8275] leading-relaxed">
                    {hasPasswordLinked
                      ? "Tài khoản admin đã liên kết mật khẩu trên Firebase. Bạn có thể nhập mật khẩu mới bên dưới nếu muốn thay đổi."
                      : "Chưa có mật khẩu gắn với tài khoản Google này. Hãy đặt mật khẩu ngay để đăng nhập bằng “admin” trên mọi thiết bị khác."}
                  </p>
                  <div className="space-y-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={linkPassword}
                      onChange={(e) => setLinkPassword(e.target.value)}
                      placeholder="Nhập mật khẩu quản trị (tối thiểu 6 ký tự)..."
                      className="w-full min-h-[44px] px-3 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                    />
                    <div className="flex gap-2">
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={linkConfirmPassword}
                        onChange={(e) => setLinkConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu..."
                        className="flex-1 min-w-0 min-h-[44px] px-3 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                      />
                      <button
                        type="submit"
                        disabled={
                          isLinkingPassword ||
                          linkPassword.length < 6 ||
                          linkConfirmPassword.length < 6
                        }
                        className="min-h-[44px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[10px] tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer"
                      >
                        {isLinkingPassword ? "Đang lưu..." : "Lưu mật khẩu"}
                      </button>
                    </div>
                  </div>
                  {linkNotice && (
                    <p className="text-[12px] text-[#8A6B49] leading-relaxed bg-white border border-[#8A6B49]/40 p-2.5">
                      {linkNotice}
                    </p>
                  )}
                </form>
              )}

              {errorMessage && (
                <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 space-y-2 text-[12px] text-[#8B2E2E]">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                  {showConsoleProvidersHelp && (
                    <a
                      href={providersConsoleUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8A6B49] hover:text-[#1C1B19] underline underline-offset-4"
                    >
                      <span>Mở Firebase Console để bật Email/Password (1 lần)</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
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
              {/* Primary 1-Click Google Firebase Auth (works across devices & browsers) */}
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => handleGoogleAdminSignIn(false)}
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
                <div className="flex flex-col items-center gap-1 text-center">
                  <p className="text-[11px] text-[#8C8275]">
                    Tự động ghi nhớ phiên và đồng bộ trực tiếp qua Firebase trên mọi thiết bị.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleGoogleAdminSignIn(true)}
                    disabled={isGoogleLoading}
                    className="text-[11px] text-[#8A6B49] hover:text-[#1C1B19] underline underline-offset-4 cursor-pointer py-1"
                  >
                    Dùng chuyển hướng Google (nếu điện thoại chặn popup)
                  </button>
                </div>
              </div>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-[#E2DDD5] w-full" />
                <span className="bg-white px-3 text-[10px] tracking-[0.16em] uppercase text-[#8C8275] shrink-0">
                  Hoặc dùng tài khoản admin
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
                    placeholder="admin"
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

                {resetNotice && (
                  <div className="border border-[#8A6B49]/50 bg-[#FAF9F6] p-3.5 text-[12px] text-[#1C1B19] leading-relaxed">
                    {resetNotice}
                  </div>
                )}

                {errorMessage && (
                  <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3.5 space-y-2.5 text-[12px] text-[#8B2E2E]">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{errorMessage}</span>
                    </div>

                    {showCredentialRecoveryActions && (
                      <div className="pt-1 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => handleGoogleAdminSignIn(false)}
                          disabled={isGoogleLoading}
                          className="min-h-[40px] px-3 bg-[#8A6B49] hover:bg-[#73583B] text-white text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>Đăng nhập Google để đặt mật khẩu admin ngay</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSendPasswordReset}
                          disabled={isSendingReset}
                          className="min-h-[40px] px-3 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] text-[#1C1B19] text-[11px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          {isSendingReset ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Mail className="w-3.5 h-3.5 text-[#8A6B49]" />
                          )}
                          <span>Gửi email đặt/khôi phục mật khẩu về Gmail</span>
                        </button>
                      </div>
                    )}

                    {showConsoleProvidersHelp && (
                      <div className="pt-1 flex flex-wrap gap-2">
                        <a
                          href={providersConsoleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-3 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[11px] font-medium inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span>Bật Email/Password trên Firebase</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}

                    {unauthorizedHost && (
                      <div className="pt-1 space-y-1.5 text-[11px] text-[#1C1B19]">
                        <p>
                          Vào Firebase Console → Authentication → Settings →{" "}
                          <strong>Authorized domains</strong> và thêm tên miền:{" "}
                          <code className="bg-white border border-[#E2DDD5] px-1.5 py-0.5">
                            {unauthorizedHost}
                          </code>
                        </p>
                        <a
                          href={authSettingsConsoleUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#8A6B49] hover:text-[#1C1B19] underline underline-offset-4 font-medium"
                        >
                          <span>Mở Firebase Auth Settings</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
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

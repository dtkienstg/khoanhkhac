import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Lock,
  ShieldCheck,
  AlertCircle,
  Loader2,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Mail,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import {
  browserSessionPersistence,
  EmailAuthProvider,
  inMemoryPersistence,
  linkWithCredential,
  sendEmailVerification,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updatePassword,
  User,
} from "firebase/auth";
import { ADMIN_EMAIL, auth, googleProvider } from "../firebase";

interface AuthModalProps {
  isOpen: boolean;
  adminToken: string | null;
  adminUsername: string | null;
  firebaseUser: User | null;
  isFirebaseAdmin: boolean;
  onClose: () => void;
  onAdminAuthenticated: (
    token: string,
    username: string,
    firebaseSynced?: boolean
  ) => void;
  onFirebaseUserReloaded: () => void;
  onLogout: () => void;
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
  isFirebaseAdmin,
  onClose,
  onAdminAuthenticated,
  onFirebaseUserReloaded,
  onLogout,
}) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [serverAvailable, setServerAvailable] = useState(true);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [expectedUsername, setExpectedUsername] = useState("admin");
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCloudSyncOptions, setShowCloudSyncOptions] = useState(false);
  const [linkPassword, setLinkPassword] = useState("");
  const [linkConfirmPassword, setLinkConfirmPassword] = useState("");
  const [linkNotice, setLinkNotice] = useState("");
  const [isLinkingPassword, setIsLinkingPassword] = useState(false);

  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [verificationEmailSent, setVerificationEmailSent] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState("");
  const [isSendingVerifyEmail, setIsSendingVerifyEmail] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);

  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const hasPasswordLinked = Boolean(
    firebaseUser?.providerData?.some((p) => p.providerId === "password")
  );
  const isUnverifiedFirebaseAdmin =
    Boolean(firebaseUser) &&
    firebaseUser?.email === ADMIN_EMAIL &&
    !isFirebaseAdmin;
  const showVerificationStep =
    needsEmailVerification || isUnverifiedFirebaseAdmin;
  const isAuthenticated = Boolean(adminToken) || isFirebaseAdmin;

  // Reset fields & check backend auth status strictly when modal opens
  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);

    setErrorMessage("");
    setLinkNotice("");
    setVerificationNotice("");
    setPassword("");
    setConfirmPassword("");
    setLinkPassword("");
    setLinkConfirmPassword("");
    setNeedsEmailVerification(
      Boolean(firebaseUser && firebaseUser.email === ADMIN_EMAIL && !isFirebaseAdmin)
    );
    setShowCloudSyncOptions(!isFirebaseAdmin || !hasPasswordLinked);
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
  }, [isOpen, adminToken]);

  // Auto-check email verification when user switches back from their mailbox tab
  useEffect(() => {
    if (!isOpen || !showVerificationStep || !verificationEmailSent) return;

    const checkOnReturn = async () => {
      if (document.visibilityState === "hidden") return;
      const curr = auth.currentUser;
      if (!curr || curr.email !== ADMIN_EMAIL) return;
      try {
        await curr.reload();
        if (curr.emailVerified) {
          await curr.getIdToken(true);
          onFirebaseUserReloaded();
          setNeedsEmailVerification(false);
          setVerificationEmailSent(false);
          onCloseRef.current();
        }
      } catch {
        // Ignore transient reload error
      }
    };

    window.addEventListener("focus", checkOnReturn);
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      window.removeEventListener("focus", checkOnReturn);
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [isOpen, showVerificationStep, verificationEmailSent, onFirebaseUserReloaded]);

  if (!isOpen) return null;

  const trySilentFirebaseEmailLogin = async (
    loginInput: string,
    pass: string
  ): Promise<{
    ok: boolean;
    needsEmailVerification?: boolean;
    errorMessage?: string;
  }> => {
    const trimmed = loginInput.trim();
    const lower = trimmed.toLowerCase();
    const isAdminAlias =
      lower === "admin" ||
      lower === expectedUsername.toLowerCase() ||
      lower === ADMIN_EMAIL.toLowerCase();

    if (!isAdminAlias) {
      return {
        ok: false,
        errorMessage: `Tài khoản "${trimmed}" không phải quản trị viên. Hãy nhập "admin".`,
      };
    }

    try {
      await setPersistence(auth, inMemoryPersistence);
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, pass);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        return {
          ok: false,
          errorMessage: "Email không khớp tài khoản quản trị Firebase.",
        };
      }
      if (!cred.user.emailVerified) {
        // Keep cred.user signed in temporarily so user can send verification email & reload cleanly
        return {
          ok: false,
          needsEmailVerification: true,
          errorMessage:
            "Mật khẩu đúng, nhưng tài khoản Firebase cần xác minh email 1 lần để mở đồng bộ đa thiết bị.",
        };
      }
      return { ok: true };
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found"
      ) {
        return {
          ok: false,
          errorMessage: "Tên đăng nhập hoặc mật khẩu chưa chính xác.",
        };
      }
      if (code === "auth/operation-not-allowed") {
        return {
          ok: false,
          errorMessage:
            "Trên bản tĩnh không có máy chủ, tài khoản admin cần bật Email/Password trong Firebase Console.",
        };
      }
      return {
        ok: false,
        errorMessage: "Tên đăng nhập hoặc mật khẩu chưa chính xác.",
      };
    }
  };

  const handleSendVerificationEmail = async () => {
    const curr = auth.currentUser;
    if (!curr) {
      setErrorMessage("Phiên tạm đã hết, vui lòng nhập lại mật khẩu.");
      setNeedsEmailVerification(false);
      return;
    }
    setErrorMessage("");
    setVerificationNotice("");
    setIsSendingVerifyEmail(true);
    try {
      await sendEmailVerification(curr);
      setVerificationEmailSent(true);
      setVerificationNotice(
        `Đã gửi thư xác minh tới ${ADMIN_EMAIL}. Hãy mở hộp thư (kiểm tra cả mục Thư rác/Spam), bấm vào liên kết từ Firebase rồi quay lại trang này.`
      );
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (code === "auth/too-many-requests") {
        setVerificationEmailSent(true);
        setVerificationNotice(
          `Thư xác minh đã được gửi trước đó tới ${ADMIN_EMAIL}. Hãy kiểm tra hộp thư đến hoặc thư rác rồi bấm kiểm tra bên dưới.`
        );
      } else {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : "Không thể gửi email xác minh lúc này."
        );
      }
    } finally {
      setIsSendingVerifyEmail(false);
    }
  };

  const handleCheckVerificationNow = async () => {
    const curr = auth.currentUser;
    if (!curr) {
      setErrorMessage("Vui lòng đăng nhập lại.");
      setNeedsEmailVerification(false);
      return;
    }
    setErrorMessage("");
    setIsCheckingVerification(true);
    try {
      await curr.reload();
      if (curr.emailVerified) {
        await curr.getIdToken(true);
        onFirebaseUserReloaded();
        setNeedsEmailVerification(false);
        setVerificationEmailSent(false);
        onCloseRef.current();
      } else {
        setErrorMessage(
          `Email ${ADMIN_EMAIL} vẫn chưa được bấm xác nhận. Hãy mở liên kết trong hộp thư rồi thử lại (hoặc bấm xác minh nhanh qua Google bên dưới).`
        );
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : "Không thể kiểm tra trạng thái xác minh."
      );
    } finally {
      setIsCheckingVerification(false);
    }
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage("Vui lòng nhập đầy đủ tài khoản và mật khẩu.");
      return;
    }

    if (serverAvailable && requiresSetup) {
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
      if (serverAvailable) {
        if (requiresSetup) {
          // Try Firebase first silently in case an account already exists there
          const fbRes = await trySilentFirebaseEmailLogin(trimmedUser, password);
          const setupRes = await fetch("/api/auth/setup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: trimmedUser,
              password,
            }),
          });
          const setupData = (await setupRes.json()) as {
            token?: string;
            username?: string;
            error?: string;
          };

          if (setupRes.ok && setupData.token) {
            setPassword("");
            setConfirmPassword("");
            setRequiresSetup(false);
            onAdminAuthenticated(
              setupData.token,
              setupData.username || expectedUsername,
              fbRes.ok
            );
            onCloseRef.current();
            return;
          }

          if (fbRes.ok) {
            setPassword("");
            setConfirmPassword("");
            onCloseRef.current();
            return;
          }

          throw new Error(setupData.error || "Không thể thiết lập tài khoản quản trị.");
        }

        // Standard server login (uses ADMIN_PASSWORD env var or claimed server password)
        const loginRes = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: trimmedUser,
            password,
          }),
        });
        const loginData = (await loginRes.json()) as {
          token?: string;
          username?: string;
          error?: string;
          requiresSetup?: boolean;
        };

        if (loginRes.ok && loginData.token) {
          // Sync Firebase Auth in background so edits save directly to Firestore across devices
          const fbRes = await trySilentFirebaseEmailLogin(
            trimmedUser,
            password
          ).catch(() => ({ ok: false, needsEmailVerification: false }));
          setPassword("");
          onAdminAuthenticated(
            loginData.token,
            loginData.username || expectedUsername,
            fbRes.ok
          );
          if (fbRes.needsEmailVerification) {
            setNeedsEmailVerification(true);
            return;
          }
          onCloseRef.current();
          return;
        }

        if (loginData.requiresSetup) {
          setRequiresSetup(true);
        }

        const fbFallback = await trySilentFirebaseEmailLogin(trimmedUser, password);
        if (fbFallback.ok) {
          setPassword("");
          onCloseRef.current();
          return;
        }
        if (fbFallback.needsEmailVerification) {
          setPassword("");
          setNeedsEmailVerification(true);
          return;
        }

        throw new Error(
          loginData.error || "Tên đăng nhập hoặc mật khẩu chưa chính xác."
        );
      }

      // Static host without Express backend: use Firebase Email/Password mapped cleanly from "admin"
      const fbRes = await trySilentFirebaseEmailLogin(trimmedUser, password);
      if (fbRes.needsEmailVerification) {
        setPassword("");
        setNeedsEmailVerification(true);
        return;
      }
      if (!fbRes.ok) {
        throw new Error(
          fbRes.errorMessage || "Tên đăng nhập hoặc mật khẩu chưa chính xác."
        );
      }

      setPassword("");
      onCloseRef.current();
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
    setIsGoogleLoading(true);
    try {
      if (forceRedirect) {
        await setPersistence(auth, browserSessionPersistence);
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      await setPersistence(auth, inMemoryPersistence);
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.email !== ADMIN_EMAIL) {
        await signOut(auth);
        setErrorMessage(
          `Tài khoản Google (${cred.user.email}) không có quyền quản trị.`
        );
        return;
      }

      setNeedsEmailVerification(false);
      setVerificationEmailSent(false);
      onFirebaseUserReloaded();

      const passwordLinked = Boolean(
        cred.user.providerData?.some((p) => p.providerId === "password")
      );
      if (!passwordLinked) {
        setShowCloudSyncOptions(true);
        setLinkNotice(
          "Đã kết nối Cloud Firebase! Bạn có thể lưu mật khẩu bên dưới nếu muốn đồng bộ lên các bản tĩnh."
        );
        return;
      }

      onCloseRef.current();
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        try {
          await setPersistence(auth, browserSessionPersistence);
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setErrorMessage("Trình duyệt chặn cửa sổ xác thực Google.");
        }
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Không thể xác thực Cloud lúc này."
        );
      }
    } finally {
      setIsGoogleLoading(false);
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
    setIsLinkingPassword(true);
    try {
      if (hasPasswordLinked) {
        await updatePassword(firebaseUser, linkPassword);
        setLinkNotice("Đã cập nhật mật khẩu đồng bộ Firebase thành công.");
      } else {
        const credential = EmailAuthProvider.credential(ADMIN_EMAIL, linkPassword);
        await linkWithCredential(firebaseUser, credential);
        setLinkNotice("Đã lưu mật khẩu đồng bộ Firebase thành công.");
      }
      setLinkPassword("");
      setLinkConfirmPassword("");
    } catch (err: unknown) {
      const code = getFirebaseErrorCode(err);
      if (code === "auth/provider-already-linked") {
        await updatePassword(firebaseUser, linkPassword);
        setLinkPassword("");
        setLinkConfirmPassword("");
        setLinkNotice("Đã cập nhật mật khẩu đồng bộ Firebase thành công.");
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
        if (e.target === e.currentTarget) onCloseRef.current();
      }}
    >
      <div className="lumina-modal-panel w-full max-w-md bg-white border border-[#E2DDD5] rounded-t-2xl sm:rounded-none overflow-hidden max-h-[92dvh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-[#E2DDD5] rounded-full mx-auto mt-2.5 shrink-0" />
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 sm:py-5 border-b border-[#E2DDD5] bg-[#FAF9F6] flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#8C8275] mb-1">
              Quản trị viên · Không lưu mật khẩu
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
            onClick={() => onCloseRef.current()}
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
              <span>Đang kiểm tra...</span>
            </div>
          ) : showVerificationStep ? (
            <div className="space-y-4">
              <div className="border border-[#8A6B49]/40 bg-[#FAF9F6] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#1C1B19] text-[13px] font-medium">
                  <Mail className="w-4 h-4 text-[#8A6B49]" />
                  <span>Xác minh email quản trị (1 lần duy nhất)</span>
                </div>
                <p className="text-[12px] text-[#8C8275] leading-relaxed">
                  Mật khẩu <strong className="text-[#1C1B19]">admin</strong> đã
                  khớp trên Firebase! Tuy nhiên tài khoản{" "}
                  <strong className="text-[#1C1B19]">{ADMIN_EMAIL}</strong>{" "}
                  chưa bấm xác minh email nên hệ thống chưa mở quyền ghi dữ liệu
                  đa thiết bị. Chỉ cần xác minh 1 lần, từ sau đăng nhập{" "}
                  <code className="bg-white border border-[#E2DDD5] px-1">
                    admin
                  </code>{" "}
                  ở mọi nơi đều vào thẳng.
                </p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleSendVerificationEmail}
                  disabled={isSendingVerifyEmail}
                  className="w-full min-h-[44px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isSendingVerifyEmail ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>
                    {verificationEmailSent
                      ? "Gửi lại email xác minh"
                      : `Gửi link xác minh tới ${ADMIN_EMAIL}`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleCheckVerificationNow}
                  disabled={isCheckingVerification}
                  className="w-full min-h-[44px] px-4 border border-[#8A6B49] bg-white hover:bg-[#8A6B49] hover:text-white text-[#8A6B49] disabled:opacity-50 text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isCheckingVerification ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  <span>Tôi đã bấm link xác minh — Kiểm tra ngay</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleGoogleAdminSignIn(false)}
                  disabled={isGoogleLoading}
                  className="w-full min-h-[42px] px-4 border border-[#E2DDD5] bg-[#FAF9F6] hover:border-[#1C1B19] text-[#1C1B19] disabled:opacity-50 text-[11px] font-medium tracking-[0.12em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {isGoogleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4 text-[#8A6B49]" />
                  )}
                  <span>Hoặc xác minh tức thì bằng Google (1 lần)</span>
                </button>
              </div>

              {verificationNotice && (
                <div className="border border-[#8A6B49]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#1C1B19]">
                  <CheckCircle2 className="w-4 h-4 text-[#8A6B49] shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{verificationNotice}</span>
                </div>
              )}

              {errorMessage && (
                <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2DDD5]">
                <button
                  type="button"
                  onClick={async () => {
                    setNeedsEmailVerification(false);
                    setVerificationNotice("");
                    setErrorMessage("");
                    await onLogout();
                  }}
                  className="min-h-[40px] px-3 text-[11px] text-[#8B2E2E] hover:underline uppercase tracking-[0.12em] cursor-pointer"
                >
                  Đổi tài khoản
                </button>
                {adminToken && (
                  <button
                    type="button"
                    onClick={() => onCloseRef.current()}
                    className="min-h-[40px] px-4 border border-[#E2DDD5] hover:border-[#1C1B19] text-[#1C1B19] text-[11px] uppercase tracking-[0.12em] cursor-pointer"
                  >
                    Dùng tạm trên máy này
                  </button>
                )}
              </div>
            </div>
          ) : isAuthenticated ? (
            <div className="space-y-4">
              <div className="border border-[#E2DDD5] bg-[#FAF9F6] p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#1C1B19] text-[13px] font-medium">
                  <ShieldCheck className="w-4 h-4 text-[#8A6B49]" />
                  <span>
                    Đang đăng nhập:{" "}
                    {adminUsername ||
                      (isFirebaseAdmin ? "admin (Firebase)" : "admin")}
                  </span>
                </div>
                <p className="text-[12px] text-[#8C8275] leading-relaxed">
                  Bạn đã mở toàn bộ quyền quản trị: đăng ảnh mới, sửa, xóa bài và
                  chỉnh sửa mọi nội dung trên trang. Phiên sẽ tự xóa khi tải lại trang.
                </p>
              </div>

              {/* Optional Cloud Sync Drawer (hidden by default so admin workflow stays clean) */}
              <div className="border border-[#E2DDD5]">
                <button
                  type="button"
                  onClick={() => setShowCloudSyncOptions((v) => !v)}
                  className="w-full min-h-[44px] px-4 flex items-center justify-between text-[11px] font-medium tracking-[0.12em] uppercase text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
                >
                  <span>
                    {isFirebaseAdmin
                      ? "Đồng bộ Cloud Firebase (Đang bật)"
                      : "Đồng bộ Cloud Firebase (Tùy chọn)"}
                  </span>
                  {showCloudSyncOptions ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showCloudSyncOptions && (
                  <div className="px-4 pb-4 pt-2 border-t border-[#E2DDD5] space-y-3 bg-[#FAF9F6]">
                    {!isFirebaseAdmin ? (
                      <div className="space-y-2.5">
                        <p className="text-[12px] text-[#8B2E2E] leading-relaxed">
                          Hiện các bài đăng/sửa chỉ lưu tạm trên thiết bị này. Để
                          khi sửa bài trên thiết bị khác dữ liệu tự động đồng bộ
                          qua Firebase Firestore, hãy kết nối 1 lần để gắn mật khẩu
                          admin cho Firebase:
                        </p>
                        <button
                          type="button"
                          onClick={() => handleGoogleAdminSignIn(false)}
                          disabled={isGoogleLoading}
                          className="w-full min-h-[42px] px-4 bg-[#8A6B49] hover:bg-[#73583B] disabled:opacity-50 text-white text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          {isGoogleLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                          <span>Kết nối &amp; Gắn mật khẩu đồng bộ</span>
                        </button>
                      </div>
                    ) : (
                      <form
                        onSubmit={handleSaveAdminPassword}
                        autoComplete="off"
                        className="space-y-2.5"
                      >
                        <div className="flex items-center gap-2 text-[12px] font-medium text-[#1C1B19]">
                          <KeyRound className="w-3.5 h-3.5 text-[#8A6B49]" />
                          <span>
                            {hasPasswordLinked
                              ? "Đổi mật khẩu đồng bộ Firebase"
                              : "Gắn mật khẩu lên Firebase (chỉ làm 1 lần)"}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8C8275] leading-relaxed">
                          {hasPasswordLinked
                            ? "Đồng bộ đa thiết bị đang bật. Mọi sửa đổi được tự động lưu lên Firebase Firestore."
                            : "Nhập mật khẩu admin tại đây 1 lần. Sau đó trên mọi thiết bị khác chỉ cần nhập 'admin' + mật khẩu là tự đồng bộ Firebase mà không cần qua Gmail."}
                        </p>
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={linkPassword}
                          onChange={(e) => setLinkPassword(e.target.value)}
                          placeholder="Mật khẩu mới (tối thiểu 6 ký tự)..."
                          className="w-full min-h-[42px] px-3 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                        />
                        <div className="flex gap-2">
                          <input
                            type="password"
                            autoComplete="new-password"
                            value={linkConfirmPassword}
                            onChange={(e) =>
                              setLinkConfirmPassword(e.target.value)
                            }
                            placeholder="Nhập lại mật khẩu..."
                            className="flex-1 min-w-0 min-h-[42px] px-3 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                          />
                          <button
                            type="submit"
                            disabled={
                              isLinkingPassword ||
                              linkPassword.length < 6 ||
                              linkConfirmPassword.length < 6
                            }
                            className="min-h-[42px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[10px] tracking-[0.14em] uppercase whitespace-nowrap cursor-pointer"
                          >
                            {isLinkingPassword ? "Đang lưu..." : "Lưu"}
                          </button>
                        </div>
                        {linkNotice && (
                          <p className="text-[12px] text-[#8A6B49]">
                            {linkNotice}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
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
                  onClick={() => onCloseRef.current()}
                  className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] font-medium tracking-[0.16em] uppercase transition-colors cursor-pointer"
                >
                  Hoàn tất
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmitCredentials}
              autoComplete="off"
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-[10px] tracking-[0.16em] uppercase text-[#8C8275] mb-1.5"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="admin-username"
                  name="lumina_admin_account"
                  type="text"
                  autoComplete="off"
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
                  {requiresSetup ? "Đặt mật khẩu Admin lần đầu" : "Mật khẩu"}
                </label>
                <input
                  id="admin-password"
                  name="lumina_admin_secret"
                  type="password"
                  autoComplete="new-password"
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
                    name="lumina_admin_secret_confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Nhập lại mật khẩu..."
                    className="w-full min-h-[44px] px-3.5 border border-[#E2DDD5] bg-[#FAF9F6] text-[16px] sm:text-[14px] text-[#1C1B19] focus:outline-none focus:border-[#8A6B49]"
                  />
                  <p className="mt-1.5 text-[11px] text-[#8C8275] leading-relaxed">
                    Khởi tạo mật khẩu trực tiếp trên máy chủ (không cần đăng nhập qua
                    email). Bạn có thể cài cố định biến{" "}
                    <code className="bg-[#FAF9F6] border border-[#E2DDD5] px-1">
                      ADMIN_PASSWORD
                    </code>{" "}
                    trong Settings → Secrets để dùng lại qua mọi lần khởi động.
                  </p>
                </div>
              )}

              {!requiresSetup && (
                <p className="text-[11px] text-[#8C8275] leading-relaxed">
                  Trang web không lưu mật khẩu hay tự giữ đăng nhập — mỗi lần mở
                  trang mới đều cần nhập lại mật khẩu.
                </p>
              )}

              {errorMessage && (
                <div className="border border-[#8B2E2E]/40 bg-[#FAF9F6] p-3 flex items-start gap-2 text-[12px] text-[#8B2E2E]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
              )}

              <div className="pt-1 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => onCloseRef.current()}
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
                    {requiresSetup ? "Thiết lập & Vào quản trị" : "Đăng nhập"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  Search,
  X,
  Bookmark,
  Plus,
  Lock,
  Loader2,
  Pencil,
  Compass,
  Clock,
  MapPin,
  Palette,
  SlidersHorizontal,
  LayoutGrid,
  Columns2,
  AlignJustify,
  Frame,
  Shuffle,
  Calendar,
  Volume2,
  Sparkles,
} from "lucide-react";
import {
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  User,
} from "firebase/auth";
import { ADMIN_EMAIL, auth } from "./firebase";
import { DEFAULT_SITE_CONTENT, getPostImages, SAMPLE_POSTS } from "./data/samplePosts";
import {
  AmbientSoundId,
  AppearancePreferences,
  CaptionStyle,
  CommentItem,
  DetectedContext,
  FeedLayoutMode,
  GeoCoordinates,
  MenuDimensionKey,
  MomentPost,
  SiteContent,
  SiteEditorTab,
  TabKey,
  TimeOfDayKey,
  VisualAnalysis,
} from "./types";
import {
  ACTIVITY_MENUS,
  buildLocationMenus,
  getEffectiveTimeOfDay,
  MOOD_MENUS,
  TIME_OF_DAY_MENUS,
} from "./utils/momentMenus";
import { getDisplayDate } from "./utils/locationAndTime";
import {
  applyAppearanceToDocument,
  LAYOUT_PRESETS,
  loadAppearancePreferences,
  saveAppearancePreferences,
} from "./utils/themePreferences";
import { AMBIENT_SOUNDS, ambientAudio } from "./utils/ambientAudio";
import {
  addCommentToMomentInFirestore,
  createMomentInFirestore,
  deleteCommentFromMomentInFirestore,
  deleteMomentInFirestore,
  resolveMomentMediaForSave,
  saveSiteContentInFirestore,
  seedSampleMomentsToFirestore,
  subscribeMoments,
  subscribeSiteContent,
  updateMomentInFirestore,
} from "./services/momentService";
import { Header } from "./components/Header";
import { HeroBanner } from "./components/HeroBanner";
import { PostCard } from "./components/PostCard";
import { MenusView, SelectedMomentMenu } from "./components/MenusView";
import { UploadModal } from "./components/UploadModal";
import { EditPostModal } from "./components/EditPostModal";
import { SiteEditorModal } from "./components/SiteEditorModal";
import { AuthModal } from "./components/AuthModal";
import { LightboxModal } from "./components/LightboxModal";
import { ConfirmDeleteModal } from "./components/ConfirmDeleteModal";
import { StatsView } from "./components/StatsView";
import { OfflineIndicator } from "./components/OfflineIndicator";
import { AppearanceStudioModal } from "./components/AppearanceStudioModal";
import { PostcardModal } from "./components/PostcardModal";

const MOOD_FILTERS: ("Tất cả" | CaptionStyle)[] = [
  "Tất cả",
  "Thơ mộng",
  "Hài hước",
  "Tối giản",
  "Tích cực",
];

const SAVED_IDS_KEY = "lumina_saved_ids_v1";
const LIKED_IDS_KEY = "lumina_liked_ids_v1";
const LOCAL_ADMIN_POSTS_KEY = "lumina_local_admin_posts_v1";
const LOCAL_DELETED_IDS_KEY = "lumina_local_deleted_ids_v1";
const LOCAL_SITE_CONTENT_KEY = "lumina_local_site_content_v1";

function loadIdSet(key: string, defaultIds: string[] = []): Set<string> {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return new Set(defaultIds);
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set(defaultIds);
  } catch {
    return new Set(defaultIds);
  }
}

function saveIdSet(key: string, set: Set<string>) {
  try {
    window.localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage limit
  }
}

function loadLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function saveLocalJson<T>(key: string, value: T): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const feedSectionRef = useRef<HTMLDivElement>(null);

  // Auth states: Admin Bearer token kept strictly in React memory
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseEmailVerified, setFirebaseEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  // Global site content & edit mode
  const [siteContent, setSiteContent] = useState<SiteContent>(
    DEFAULT_SITE_CONTENT
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSiteEditorOpen, setIsSiteEditorOpen] = useState(false);
  const [siteEditorTab, setSiteEditorTab] = useState<SiteEditorTab>("hero");

  // Cloud moments + local admin overrides + bookmark/like sets
  const [cloudMoments, setCloudMoments] = useState<MomentPost[]>([]);
  const [localAdminPosts, setLocalAdminPosts] = useState<MomentPost[]>(() =>
    loadLocalJson<MomentPost[]>(LOCAL_ADMIN_POSTS_KEY, [])
  );
  const [localDeletedIds, setLocalDeletedIds] = useState<Set<string>>(() =>
    loadIdSet(LOCAL_DELETED_IDS_KEY, [])
  );
  const [localSiteContent, setLocalSiteContent] = useState<SiteContent | null>(
    () => loadLocalJson<SiteContent | null>(LOCAL_SITE_CONTENT_KEY, null)
  );
  const [isLoadingMoments, setIsLoadingMoments] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string>("");
  const [savedIds, setSavedIds] = useState<Set<string>>(() =>
    loadIdSet(SAVED_IDS_KEY, [
      "sample-ca-phe-sang",
      "sample-hoang-hon-song",
      "sample-pho-nong",
    ])
  );
  const [likedIds, setLikedIds] = useState<Set<string>>(() =>
    loadIdSet(LIKED_IDS_KEY, ["sample-hoang-hon-song"])
  );

  // UI Navigation & Filters
  const [activeTab, setActiveTab] = useState<TabKey>("feed");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedStyleFilter, setSelectedStyleFilter] = useState<
    "Tất cả" | CaptionStyle
  >("Tất cả");
  const [selectedMonthFilter, setSelectedMonthFilter] = useState<string>("all");
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [activeMenuDimension, setActiveMenuDimension] =
    useState<MenuDimensionKey>("all");
  const [selectedMenuItem, setSelectedMenuItem] =
    useState<SelectedMomentMenu | null>(null);

  // Appearance Themes, Layouts, Effects, Ambient Audio & Postcard Studio
  const [appearancePrefs, setAppearancePrefs] = useState<AppearancePreferences>(
    () => loadAppearancePreferences()
  );
  const [isAppearanceOpen, setIsAppearanceOpen] = useState(false);
  const [postcardTarget, setPostcardTarget] = useState<MomentPost | null>(null);
  const [ambientSound, setAmbientSound] = useState<AmbientSoundId>("off");
  const [ambientVolume, setAmbientVolume] = useState<number>(0.35);
  const spotlightRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [postToEdit, setPostToEdit] = useState<MomentPost | null>(null);
  const [lightboxPost, setLightboxPost] = useState<MomentPost | null>(null);
  const [lightboxInitialPhotoIndex, setLightboxInitialPhotoIndex] =
    useState<number>(0);
  const [postToDelete, setPostToDelete] = useState<MomentPost | null>(null);

  // Scroll states
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toastMessage, setToastMessage] = useState<string>("");

  const isFirebaseAdmin =
    firebaseEmailVerified &&
    firebaseUser?.email === ADMIN_EMAIL;
  const isAdmin = Boolean(adminToken) || isFirebaseAdmin;

  const getAuthToken = async (): Promise<string | null> => {
    if (adminToken) return adminToken;
    if (isFirebaseAdmin && firebaseUser) {
      try {
        return await firebaseUser.getIdToken();
      } catch {
        return null;
      }
    }
    return null;
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? "" : prev));
    }, 3400);
  };

  const effectiveSiteContent = localSiteContent ?? siteContent;

  // Update browser document title dynamically if brandName changes
  useEffect(() => {
    document.title = `${effectiveSiteContent.brandName} — ${effectiveSiteContent.footerTagline}`;
  }, [effectiveSiteContent.brandName, effectiveSiteContent.footerTagline]);

  // Apply selected theme, reveal animation style, and Ken Burns preference to <html>
  useEffect(() => {
    applyAppearanceToDocument(appearancePrefs);
    saveAppearancePreferences(appearancePrefs);
  }, [appearancePrefs]);

  // Desktop cursor spotlight tracking (GPU transform only, no React re-renders)
  useEffect(() => {
    if (!appearancePrefs.effects.spotlightCursor) return;
    if (
      typeof window === "undefined" ||
      window.matchMedia("(hover: none), (pointer: coarse), (prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    let rafId = 0;
    const onPointerMove = (e: PointerEvent) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = spotlightRef.current;
        if (!el) return;
        el.style.opacity = "1";
        el.style.transform = `translate3d(${e.clientX - 230}px, ${e.clientY - 230}px, 0)`;
      });
    };
    const onPointerLeave = () => {
      if (spotlightRef.current) spotlightRef.current.style.opacity = "0";
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
    };
  }, [appearancePrefs.effects.spotlightCursor]);

  // Stop ambient sound engine on unmount
  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  // Subscribe to Firebase Auth state & handle redirect login results (mobile/external devices)
  useEffect(() => {
    getRedirectResult(auth)
      .then(async (result) => {
        if (!result?.user) return;
        if (result.user.email !== ADMIN_EMAIL) {
          const emailLabel = result.user.email || "khác";
          await signOut(auth);
          showToast(
            `Tài khoản Google (${emailLabel}) không có quyền quản trị (${ADMIN_EMAIL}).`
          );
          return;
        }
        setIsEditMode(true);
        const hasPassword = result.user.providerData?.some(
          (p) => p.providerId === "password"
        );
        if (!hasPassword) {
          setIsAuthOpen(true);
          showToast("Đã đăng nhập Google Admin. Bạn có thể đặt mật khẩu cho tài khoản admin ngay.");
        } else {
          showToast("Đã đăng nhập quyền Admin bằng tài khoản Google.");
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : "";
        if (msg.includes("auth/unauthorized-domain")) {
          showToast(
            `Tên miền ${window.location.hostname} chưa được thêm vào Authorized domains trong Firebase.`
          );
        }
      });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setFirebaseEmailVerified(Boolean(user?.emailVerified));
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Subscribe to Firestore moments & global site content once Auth gate resolves
  useEffect(() => {
    if (!authReady) return;
    setIsLoadingMoments(true);
    setFirestoreError("");

    const unsubMoments = subscribeMoments(
      isFirebaseAdmin,
      savedIds,
      likedIds,
      (items) => {
        setCloudMoments(items);
        setIsLoadingMoments(false);
      },
      (err) => {
        setFirestoreError(err.message);
        setIsLoadingMoments(false);
      }
    );

    const unsubSite = subscribeSiteContent((content) => {
      setSiteContent(content);
    });

    return () => {
      unsubMoments();
      unsubSite();
    };
  }, [authReady, isFirebaseAdmin]);

  // Merge cloud moments (or local sample preview) + local admin overrides/creations
  const posts: MomentPost[] = useMemo(() => {
    const baseList =
      cloudMoments.length > 0
        ? cloudMoments
        : SAMPLE_POSTS.map((p) => ({ ...p, isLocalSample: true }));

    const localOverrideMap = new Map<string, MomentPost>();
    const localAdditions: MomentPost[] = [];
    for (const lp of localAdminPosts) {
      if (localDeletedIds.has(lp.id)) continue;
      if (baseList.some((bp) => bp.id === lp.id)) {
        localOverrideMap.set(lp.id, lp);
      } else {
        localAdditions.push(lp);
      }
    }

    const merged = [
      ...localAdditions,
      ...baseList
        .filter((bp) => !localDeletedIds.has(bp.id))
        .map((bp) => localOverrideMap.get(bp.id) ?? bp),
    ];

    return merged.map((post) => {
      const liked = likedIds.has(post.id);
      const baseLikedInSample =
        post.isLocalSample && post.id === "sample-hoang-hon-song";
      const adjustedLikes = post.isLocalSample
        ? Math.max(
            0,
            post.likes +
              (liked && !baseLikedInSample
                ? 1
                : !liked && baseLikedInSample
                  ? -1
                  : 0)
          )
        : post.likes + (liked ? 1 : 0);

      return {
        ...post,
        isSaved: savedIds.has(post.id),
        isLiked: liked,
        likes: adjustedLikes,
      };
    });
  }, [cloudMoments, localAdminPosts, localDeletedIds, savedIds, likedIds]);

  // Track scroll progress, sticky elevation, and scroll-to-top visibility
  useEffect(() => {
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const scrollTop = window.scrollY;
        const docHeight =
          document.documentElement.scrollHeight - window.innerHeight;
        const progress =
          docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
        setScrollProgress(progress);
        setIsScrolled(scrollTop > 24);
        setShowScrollTop(scrollTop > 380);
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  // Lock body scroll only on mobile when filter bottom sheet is open
  useEffect(() => {
    if (!isFilterDrawerOpen) return;
    const isMobileSheet = window.innerWidth < 640;
    if (isMobileSheet) {
      document.body.style.overflow = "hidden";
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFilterDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      if (isMobileSheet) {
        document.body.style.overflow = "";
      }
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFilterDrawerOpen]);

  const savedPosts = useMemo(() => posts.filter((p) => p.isSaved), [posts]);

  const locationMenus = useMemo(() => buildLocationMenus(posts), [posts]);

  const availableMonths = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of posts) {
      const iso = getDisplayDate(p);
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([key, count]) => {
        const [yr, mo] = key.split("-");
        return { key, label: `Th.${Number(mo)}/${yr}`, count };
      });
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (selectedMenuItem && !selectedMenuItem.predicate(post)) {
        return false;
      }
      if (
        selectedStyleFilter !== "Tất cả" &&
        post.style !== selectedStyleFilter
      ) {
        return false;
      }
      if (selectedMonthFilter !== "all") {
        const d = new Date(getDisplayDate(post));
        if (Number.isNaN(d.getTime())) return false;
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        if (ym !== selectedMonthFilter) return false;
      }
      if (q) {
        const haystack = [
          post.caption,
          post.context,
          post.style,
          post.locationLabel ?? "",
          ...post.hashtags,
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [posts, searchQuery, selectedStyleFilter, selectedMonthFilter, selectedMenuItem]);

  const handleChangeAmbientSound = (sound: AmbientSoundId) => {
    setAmbientSound(sound);
    ambientAudio.setVolume(ambientVolume);
    ambientAudio.play(sound);
    const meta = AMBIENT_SOUNDS.find((s) => s.id === sound);
    if (sound === "off") {
      showToast("Đã tắt âm thanh nền.");
    } else if (meta) {
      showToast(`Đang phát âm thanh không gian: ${meta.name}`);
    }
  };

  const handleChangeAmbientVolume = (vol: number) => {
    setAmbientVolume(vol);
    ambientAudio.setVolume(vol);
  };

  const handleRandomMemory = () => {
    const pool = filteredPosts.length > 0 ? filteredPosts : posts;
    if (pool.length === 0) return;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setLightboxInitialPhotoIndex(0);
    setLightboxPost(picked);
    showToast("Đã mở ngẫu nhiên một ký ức trong nhật ký.");
  };

  const handleExportBackupJson = () => {
    try {
      const payload = {
        app: effectiveSiteContent.brandName,
        exportedAt: new Date().toISOString(),
        totalMoments: posts.length,
        siteContent: effectiveSiteContent,
        moments: posts,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lumina-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Đã xuất sao lưu ${posts.length} khoảnh khắc (.json).`);
    } catch {
      showToast("Không thể xuất tệp sao lưu trên trình duyệt này.");
    }
  };

  const handlePrintBook = () => {
    window.print();
  };

  const handleToggleLike = (id: string) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveIdSet(LIKED_IDS_KEY, next);
      return next;
    });
  };

  const handleToggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveIdSet(SAVED_IDS_KEY, next);
      return next;
    });
  };

  const handleLocalCreateMoment = (createdPost: MomentPost) => {
    setLocalAdminPosts((prev) => {
      const next = [createdPost, ...prev.filter((p) => p.id !== createdPost.id)];
      saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
      return next;
    });
  };

  const handleAddComment = async (
    id: string,
    author: string,
    content: string
  ): Promise<CommentItem | null> => {
    if (!isAdmin) return null;
    const target = posts.find((p) => p.id === id);
    if (
      isFirebaseAdmin &&
      firebaseUser?.uid &&
      target &&
      !target.isLocalSample &&
      !target.isLocalOnly
    ) {
      try {
        const created = await addCommentToMomentInFirestore(
          id,
          author,
          content,
          firebaseUser.uid
        );
        showToast("Đã lưu ghi chú lên Firestore.");
        return created;
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Không thể lưu ghi chú.");
        return null;
      }
    }

    const localComment: CommentItem = {
      id: `cmt_${Date.now()}`,
      author: author.trim() || "Admin",
      content: content.trim(),
      createdAt: new Date().toISOString(),
    };
    if (target) {
      const updatedPost: MomentPost = {
        ...target,
        comments: [...target.comments, localComment],
      };
      setLocalAdminPosts((prev) => {
        const next = [updatedPost, ...prev.filter((p) => p.id !== id)];
        saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
        return next;
      });
    }
    showToast("Đã lưu ghi chú.");
    return localComment;
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!isAdmin) return;
    const target = posts.find((p) => p.id === postId);
    if (
      isFirebaseAdmin &&
      target &&
      !target.isLocalSample &&
      !target.isLocalOnly
    ) {
      try {
        await deleteCommentFromMomentInFirestore(postId, commentId);
        showToast("Đã xóa ghi chú.");
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : "Không thể xóa ghi chú.");
      }
      return;
    }

    if (target) {
      const updatedPost: MomentPost = {
        ...target,
        comments: target.comments.filter((c) => c.id !== commentId),
      };
      setLocalAdminPosts((prev) => {
        const next = [updatedPost, ...prev.filter((p) => p.id !== postId)];
        saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
        return next;
      });
    }
    showToast("Đã xóa ghi chú.");
  };

  const handleEditSave = async (
    postId: string,
    patch: {
      imageUrl?: string;
      imageUrls?: string[];
      storagePath?: string;
      storagePaths?: string[];
      caption: string;
      hashtags: string[];
      style: CaptionStyle;
      context: DetectedContext;
      timeOfDay?: TimeOfDayKey;
      capturedAt?: string;
      locationLabel?: string;
      coordinates?: GeoCoordinates | null;
      likes?: number;
      visualAnalysis?: VisualAnalysis;
    },
    options?: { silent?: boolean }
  ) => {
    if (!isAdmin) return;
    const target = posts.find((p) => p.id === postId);
    if (!target) return;

    if (isFirebaseAdmin && firebaseUser?.uid) {
      if (!target.isLocalSample && !target.isLocalOnly) {
        await updateMomentInFirestore(postId, patch);
      } else {
        const rawUrls =
          patch.imageUrls && patch.imageUrls.length > 0
            ? patch.imageUrls
            : getPostImages(target);
        const rawPaths =
          patch.storagePaths ??
          target.storagePaths ??
          (target.storagePath ? [target.storagePath] : []);
        const needsMediaUpload = rawUrls.some((u) => u.startsWith("data:"));
        const media = needsMediaUpload
          ? await resolveMomentMediaForSave(
              rawUrls.map((src, idx) => ({ src, storagePath: rawPaths[idx] })),
              postId,
              firebaseUser.uid
            )
          : {
              imageUrl: patch.imageUrl ?? rawUrls[0] ?? target.imageUrl,
              imageUrls: rawUrls,
              storagePath: patch.storagePath ?? rawPaths[0],
              storagePaths: rawPaths,
            };

        await createMomentInFirestore({
          id: postId,
          imageUrl: media.imageUrl,
          imageUrls: media.imageUrls,
          storagePath: media.storagePath,
          storagePaths: media.storagePaths,
          caption: patch.caption,
          hashtags: patch.hashtags,
          style: patch.style,
          context: patch.context,
          timeOfDay: patch.timeOfDay ?? target.timeOfDay,
          capturedAt: patch.capturedAt ?? target.capturedAt ?? target.createdAt,
          locationLabel: patch.locationLabel,
          coordinates:
            patch.coordinates === null
              ? undefined
              : (patch.coordinates ?? target.coordinates),
          likes: patch.likes ?? target.likes,
          visualAnalysis: patch.visualAnalysis ?? target.visualAnalysis,
          authorUid: firebaseUser.uid,
        });
      }

      setLocalAdminPosts((prev) => {
        if (!prev.some((p) => p.id === postId)) return prev;
        const next = prev.filter((p) => p.id !== postId);
        saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
        return next;
      });
      if (!options?.silent) {
        showToast("Đã lưu thay đổi lên Firebase (đồng bộ mọi thiết bị).");
      }
      return;
    }

    const updatedPost: MomentPost = {
      ...target,
      imageUrl: patch.imageUrl ?? target.imageUrl,
      imageUrls: patch.imageUrls ?? target.imageUrls,
      storagePath: patch.storagePath ?? target.storagePath,
      storagePaths: patch.storagePaths ?? target.storagePaths,
      caption: patch.caption,
      hashtags: patch.hashtags,
      style: patch.style,
      context: patch.context,
      timeOfDay: patch.timeOfDay,
      capturedAt: patch.capturedAt ?? target.capturedAt,
      locationLabel: patch.locationLabel,
      coordinates:
        patch.coordinates === null
          ? undefined
          : (patch.coordinates ?? target.coordinates),
      likes: patch.likes ?? target.likes,
      visualAnalysis: patch.visualAnalysis ?? target.visualAnalysis,
      updatedAt: new Date().toISOString(),
    };

    setLocalAdminPosts((prev) => {
      const next = [updatedPost, ...prev.filter((p) => p.id !== postId)];
      saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
      return next;
    });
    if (!options?.silent) {
      showToast(
        "Đã lưu trên máy này (chưa đồng bộ Cloud sang thiết bị khác)."
      );
    }
  };

  const handleSaveSiteContent = async (nextContent: SiteContent) => {
    if (!isAdmin) return;
    if (isFirebaseAdmin && firebaseUser?.uid) {
      await saveSiteContentInFirestore(nextContent, firebaseUser.uid);
      setLocalSiteContent(null);
      window.localStorage.removeItem(LOCAL_SITE_CONTENT_KEY);
      showToast("Đã cập nhật nội dung trang web lên Firebase (mọi thiết bị).");
      return;
    }

    setLocalSiteContent(nextContent);
    saveLocalJson(LOCAL_SITE_CONTENT_KEY, nextContent);
    showToast("Đã lưu nội dung trang web trên máy này (chưa đồng bộ Cloud).");
  };

  const handleConfirmDelete = async () => {
    if (!postToDelete || !isAdmin) return;
    if (
      isFirebaseAdmin &&
      !postToDelete.isLocalSample &&
      !postToDelete.isLocalOnly
    ) {
      try {
        await deleteMomentInFirestore(
          postToDelete.id,
          postToDelete.storagePath,
          postToDelete.storagePaths
        );
        setPostToDelete(null);
        showToast("Đã xóa khoảnh khắc khỏi Firebase.");
      } catch (err: unknown) {
        setPostToDelete(null);
        showToast(
          err instanceof Error ? err.message : "Không thể xóa bài đăng."
        );
      }
      return;
    }

    const deletedId = postToDelete.id;
    setLocalAdminPosts((prev) => {
      const next = prev.filter((p) => p.id !== deletedId);
      saveLocalJson(LOCAL_ADMIN_POSTS_KEY, next);
      return next;
    });
    setLocalDeletedIds((prev) => {
      const next = new Set(prev);
      next.add(deletedId);
      saveIdSet(LOCAL_DELETED_IDS_KEY, next);
      return next;
    });
    setPostToDelete(null);
    showToast("Đã xóa khoảnh khắc.");
  };

  const handleSeedSamplesToCloud = async () => {
    if (!isAdmin) return;
    if (!isFirebaseAdmin || !firebaseUser?.uid) {
      setIsAuthOpen(true);
      showToast("Vui lòng xác thực tài khoản quản trị Firebase để lưu 4 bài mẫu.");
      return;
    }
    try {
      await seedSampleMomentsToFirestore(firebaseUser.uid);
      showToast("Đã lưu 4 khoảnh khắc mẫu lên Firebase Firestore.");
    } catch (err: unknown) {
      showToast(
        err instanceof Error ? err.message : "Lỗi đồng bộ bài mẫu lên Firestore."
      );
    }
  };

  const handleLogout = async () => {
    setAdminToken(null);
    setAdminUsername(null);
    setFirebaseEmailVerified(false);
    setIsEditMode(false);
    setIsSiteEditorOpen(false);
    setIsUploadOpen(false);
    setPostToEdit(null);
    setPostToDelete(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore signout error
    }
    showToast("Đã đăng xuất. Trang trở về chế độ chỉ xem.");
  };

  const openSiteEditor = (tab: SiteEditorTab) => {
    setSiteEditorTab(tab);
    setIsSiteEditorOpen(true);
  };

  const handleJumpToStyle = (style: CaptionStyle) => {
    setSelectedStyleFilter(style);
    setActiveTab("feed");
    window.setTimeout(() => {
      feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  const handleSelectMomentMenu = (selection: SelectedMomentMenu) => {
    setSelectedMenuItem(selection);
    setActiveMenuDimension(selection.dimension);
    setSelectedStyleFilter("Tất cả");
    setActiveTab("feed");
    window.setTimeout(() => {
      feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  const resetAllFilters = () => {
    setSearchQuery("");
    setSelectedStyleFilter("Tất cả");
    setSelectedMonthFilter("all");
    setSelectedMenuItem(null);
    setActiveMenuDimension("all");
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedStyleFilter !== "Tất cả" ||
    selectedMonthFilter !== "all" ||
    Boolean(selectedMenuItem);

  const layoutIcon = (id: FeedLayoutMode) => {
    switch (id) {
      case "editorial":
        return <LayoutGrid className="w-3.5 h-3.5" />;
      case "masonry":
        return <Columns2 className="w-3.5 h-3.5" />;
      case "timeline":
        return <AlignJustify className="w-3.5 h-3.5" />;
      case "polaroid":
        return <Frame className="w-3.5 h-3.5" />;
    }
  };

  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scrollProgress);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--lumina-bg)] text-[var(--lumina-ink)] pb-[calc(4rem+env(safe-area-inset-bottom,0px))] md:pb-0 relative transition-colors duration-300">
      {/* Subtle Film Grain Overlay */}
      {appearancePrefs.effects.filmGrain && (
        <div className="lumina-film-grain" aria-hidden="true" />
      )}

      {/* Desktop Ambient Cursor Spotlight */}
      {appearancePrefs.effects.spotlightCursor && (
        <div
          ref={spotlightRef}
          className="lumina-spotlight-cursor opacity-0 hidden md:block"
          aria-hidden="true"
        />
      )}

      <Header
        activeTab={activeTab}
        siteContent={effectiveSiteContent}
        isAdmin={isAdmin}
        isFirebaseAdmin={isFirebaseAdmin}
        isEditMode={isEditMode}
        canSeedCloud={isFirebaseAdmin && cloudMoments.length === 0}
        scrollProgress={scrollProgress}
        isScrolled={isScrolled}
        totalMoments={posts.length}
        savedCount={savedPosts.length}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenUpload={() => {
          if (!isAdmin) {
            setIsAuthOpen(true);
            return;
          }
          setIsUploadOpen(true);
        }}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={handleLogout}
        onToggleEditMode={() => setIsEditMode((v) => !v)}
        onOpenSiteEditor={openSiteEditor}
        onSeedSamplesToCloud={handleSeedSamplesToCloud}
        onOpenAppearance={() => setIsAppearanceOpen(true)}
      />

      <main className="flex-1">
        {activeTab === "feed" && (
          <>
            <HeroBanner
              siteContent={effectiveSiteContent}
              isAdmin={isAdmin}
              isEditMode={isEditMode}
              onOpenUpload={() => setIsUploadOpen(true)}
              onOpenAuth={() => setIsAuthOpen(true)}
              onOpenSiteEditor={openSiteEditor}
              onScrollToFeed={() =>
                feedSectionRef.current?.scrollIntoView({ behavior: "smooth" })
              }
            />

            {/* Feed Filter & Search Bar */}
            <section
              ref={feedSectionRef}
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-14 pb-16 space-y-8 relative z-10"
            >
              <div className="border-b border-[var(--lumina-border)] pb-6 space-y-4">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-muted)] mb-1.5">
                        {effectiveSiteContent.feedKicker}
                      </p>
                      <h2 className="font-serif text-[32px] sm:text-[40px] font-normal text-[var(--lumina-ink)] leading-none">
                        {effectiveSiteContent.feedTitle}
                      </h2>
                    </div>

                    {isAdmin && isEditMode && (
                      <button
                        type="button"
                        onClick={() => openSiteEditor("sections")}
                        className="lumina-no-print min-h-[36px] px-3 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Sửa tiêu đề</span>
                      </button>
                    )}
                  </div>

                  {/* Clean Search Box + Single Collapsible Filter Menu Button */}
                  <div className="lumina-no-print flex flex-wrap sm:flex-nowrap items-center gap-2.5 w-full md:w-auto">
                    <div className="relative flex-1 sm:w-64 md:w-72">
                      <Search className="w-4 h-4 text-[var(--lumina-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm khoảnh khắc..."
                        aria-label="Tìm kiếm khoảnh khắc"
                        className="w-full min-h-[44px] pl-10 pr-10 bg-[var(--lumina-surface)] border border-[var(--lumina-border)] text-[16px] sm:text-[13px] text-[var(--lumina-ink)] placeholder:text-[var(--lumina-muted)] focus:outline-none focus:border-[var(--lumina-accent)]"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          aria-label="Xóa từ khóa tìm kiếm"
                          className="min-h-[44px] min-w-[44px] absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsFilterDrawerOpen((v) => !v)}
                      aria-expanded={isFilterDrawerOpen}
                      className={`min-h-[44px] px-4 border text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isFilterDrawerOpen || hasActiveFilters
                          ? "bg-[var(--lumina-btn-bg)] border-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)]"
                          : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Menu &amp; Lọc</span>
                    </button>
                  </div>
                </div>

                {/* Feed Experience Toolbar: Layout Switcher + Random Memory + Ambient + Appearance */}
                <div className="lumina-no-print flex flex-wrap items-center justify-between gap-2.5 pt-1">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
                    {LAYOUT_PRESETS.map((layout) => {
                      const active = appearancePrefs.layout === layout.id;
                      return (
                        <button
                          key={layout.id}
                          type="button"
                          onClick={() =>
                            setAppearancePrefs((prev) => ({
                              ...prev,
                              layout: layout.id,
                            }))
                          }
                          title={layout.description}
                          className={`min-h-[36px] px-3 border text-[11px] tracking-[0.1em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                              : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                          }`}
                        >
                          {layoutIcon(layout.id)}
                          <span>{layout.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-0.5">
                    <button
                      type="button"
                      onClick={handleRandomMemory}
                      disabled={posts.length === 0}
                      className="min-h-[36px] px-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[11px] tracking-[0.1em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                      <span>Ký ức ngẫu nhiên</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const target = filteredPosts[0] ?? posts[0];
                        if (!target) return;
                        setLightboxInitialPhotoIndex(0);
                        setLightboxPost(target);
                      }}
                      disabled={posts.length === 0}
                      className="min-h-[36px] px-3 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-accent)] text-[11px] tracking-[0.1em] uppercase text-[var(--lumina-ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-45"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                      <span>Triển lãm</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAppearanceOpen(true)}
                      className={`min-h-[36px] px-3 border text-[11px] tracking-[0.1em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        ambientSound !== "off"
                          ? "border-[var(--lumina-accent)] bg-[var(--lumina-surface-alt)] text-[var(--lumina-accent)]"
                          : "border-[var(--lumina-border)] bg-[var(--lumina-surface)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                      }`}
                    >
                      {ambientSound !== "off" ? (
                        <Volume2 className="w-3.5 h-3.5" />
                      ) : (
                        <Palette className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                      )}
                      <span>
                        {ambientSound !== "off" ? "Âm thanh & Giao diện" : "Giao diện & Hiệu ứng"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Year-Month Timeline Archive Bar */}
                {availableMonths.length > 1 && (
                  <div className="lumina-no-print flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
                    <span className="inline-flex items-center gap-1 text-[10px] tracking-[0.14em] uppercase text-[var(--lumina-muted)] shrink-0">
                      <Calendar className="w-3.5 h-3.5 text-[var(--lumina-accent)]" />
                      <span>Lưu trữ:</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedMonthFilter("all")}
                      className={`min-h-[32px] px-2.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        selectedMonthFilter === "all"
                          ? "bg-[var(--lumina-btn-bg)] border-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)]"
                          : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)]"
                      }`}
                    >
                      Mọi tháng ({posts.length})
                    </button>
                    {availableMonths.map((m) => {
                      const active = selectedMonthFilter === m.key;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          onClick={() =>
                            setSelectedMonthFilter(active ? "all" : m.key)
                          }
                          className={`min-h-[32px] px-2.5 text-[11px] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                              : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)]"
                          }`}
                        >
                          {m.label} ({m.count})
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Desktop Collapsible Architectural Filter & Menu Drawer */}
                {isFilterDrawerOpen && (
                  <div className="lumina-no-print hidden sm:block bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                        {(
                          [
                            { key: "all", label: "Tất cả", icon: null },
                            {
                              key: "time",
                              label: "Buổi trong ngày",
                              icon: <Clock className="w-3.5 h-3.5" />,
                            },
                            {
                              key: "activity",
                              label: "Hoạt động",
                              icon: <Compass className="w-3.5 h-3.5" />,
                            },
                            {
                              key: "location",
                              label: "Địa điểm",
                              icon: <MapPin className="w-3.5 h-3.5" />,
                            },
                            {
                              key: "mood",
                              label: "Sắc thái",
                              icon: <Palette className="w-3.5 h-3.5" />,
                            },
                          ] as {
                            key: MenuDimensionKey;
                            label: string;
                            icon: React.ReactNode;
                          }[]
                        ).map((dim) => {
                          const isActive = activeMenuDimension === dim.key;
                          return (
                            <button
                              key={dim.key}
                              type="button"
                              onClick={() => {
                                setActiveMenuDimension(dim.key);
                                if (dim.key === "all") {
                                  setSelectedMenuItem(null);
                                }
                              }}
                              className={`min-h-[40px] px-3.5 text-[11px] font-medium tracking-[0.14em] uppercase border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                                isActive
                                  ? "bg-[var(--lumina-btn-bg)] border-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)]"
                                  : "bg-[var(--lumina-surface-alt)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              {dim.icon}
                              <span>{dim.label}</span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("menus");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="min-h-[40px] px-3 text-[11px] font-medium tracking-[0.14em] uppercase text-[var(--lumina-accent)] hover:text-[var(--lumina-ink)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Thư viện Chuyên mục →
                        </button>
                      </div>
                    </div>

                    {/* Sub-menu Poetic Items for Selected Dimension */}
                    {activeMenuDimension === "all" && (
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                        {MOOD_FILTERS.map((mood) => {
                          const active =
                            !selectedMenuItem && selectedStyleFilter === mood;
                          return (
                            <button
                              key={mood}
                              type="button"
                              onClick={() => {
                                setSelectedMenuItem(null);
                                setSelectedStyleFilter(mood);
                              }}
                              className={`min-h-[38px] px-3.5 text-[11px] tracking-[0.12em] uppercase border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                active
                                  ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                                  : "bg-[var(--lumina-surface-alt)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              {mood}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeMenuDimension === "time" && (
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                        {TIME_OF_DAY_MENUS.map((item) => {
                          const count = posts.filter(
                            (p) => getEffectiveTimeOfDay(p) === item.key
                          ).length;
                          const active =
                            selectedMenuItem?.dimension === "time" &&
                            selectedMenuItem.key === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                setSelectedMenuItem(
                                  active
                                    ? null
                                    : {
                                        dimension: "time",
                                        key: item.key,
                                        title: item.title,
                                        subtitle: item.poeticSubtitle,
                                        badgeText: `Thời khắc · ${item.timeRange}`,
                                        predicate: (p) =>
                                          getEffectiveTimeOfDay(p) === item.key,
                                      }
                                )
                              }
                              className={`min-h-[42px] px-4 text-[12px] border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                                active
                                  ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                                  : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              <span>{item.title}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  active ? "opacity-85" : "text-[var(--lumina-muted)]"
                                }`}
                              >
                                ({count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeMenuDimension === "activity" && (
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                        {ACTIVITY_MENUS.map((item) => {
                          const count = posts.filter(
                            (p) => p.context === item.key
                          ).length;
                          const active =
                            selectedMenuItem?.dimension === "activity" &&
                            selectedMenuItem.key === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                setSelectedMenuItem(
                                  active
                                    ? null
                                    : {
                                        dimension: "activity",
                                        key: item.key,
                                        title: item.title,
                                        subtitle: item.poeticSubtitle,
                                        badgeText: `Hoạt động · ${item.key}`,
                                        predicate: (p) => p.context === item.key,
                                      }
                                )
                              }
                              className={`min-h-[42px] px-4 text-[12px] border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                                active
                                  ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                                  : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              <span>{item.title}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  active ? "opacity-85" : "text-[var(--lumina-muted)]"
                                }`}
                              >
                                ({count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeMenuDimension === "location" && (
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                        {locationMenus.map((item) => {
                          const count = posts.filter(item.matcher).length;
                          const active =
                            selectedMenuItem?.dimension === "location" &&
                            selectedMenuItem.key === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                setSelectedMenuItem(
                                  active
                                    ? null
                                    : {
                                        dimension: "location",
                                        key: item.key,
                                        title: item.title,
                                        subtitle: item.poeticSubtitle,
                                        badgeText:
                                          item.kind === "space"
                                            ? "Không gian"
                                            : "Địa điểm ghi dấu",
                                        predicate: item.matcher,
                                      }
                                )
                              }
                              className={`min-h-[42px] px-4 text-[12px] border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                                active
                                  ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                                  : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              <span>{item.title}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  active ? "opacity-85" : "text-[var(--lumina-muted)]"
                                }`}
                              >
                                ({count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {activeMenuDimension === "mood" && (
                      <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                        {MOOD_MENUS.map((item) => {
                          const matcher = (p: MomentPost) =>
                            item.kind === "style"
                              ? p.style === (item.value as CaptionStyle)
                              : p.visualAnalysis.tone === item.value;
                          const count = posts.filter(matcher).length;
                          const active =
                            selectedMenuItem?.dimension === "mood" &&
                            selectedMenuItem.key === item.key;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() =>
                                setSelectedMenuItem(
                                  active
                                    ? null
                                    : {
                                        dimension: "mood",
                                        key: item.key,
                                        title: item.title,
                                        subtitle: item.poeticSubtitle,
                                        badgeText:
                                          item.kind === "style"
                                            ? `Phong cách · ${item.value}`
                                            : `Ánh sáng · ${item.value}`,
                                        predicate: matcher,
                                      }
                                )
                              }
                              className={`min-h-[42px] px-4 text-[12px] border transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                                active
                                  ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                                  : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)] hover:border-[var(--lumina-accent)]"
                              }`}
                            >
                              <span>{item.title}</span>
                              <span
                                className={`tabular-nums text-[11px] ${
                                  active ? "opacity-85" : "text-[var(--lumina-muted)]"
                                }`}
                              >
                                ({count})
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Curated Active Menu Editorial Banner */}
                {selectedMenuItem && (
                  <div className="bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-accent)]">
                        {selectedMenuItem.badgeText}
                      </p>
                      <h3 className="font-serif text-[26px] sm:text-[30px] text-[var(--lumina-ink)] font-normal leading-tight">
                        {selectedMenuItem.title}
                      </h3>
                      <p className="text-[13px] text-[var(--lumina-muted)]">
                        {selectedMenuItem.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveTab("menus");
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="min-h-[40px] px-4 border border-[var(--lumina-border)] hover:border-[var(--lumina-accent)] text-[11px] tracking-[0.14em] uppercase text-[var(--lumina-ink)] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Đổi menu
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedMenuItem(null)}
                        className="min-h-[40px] px-4 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.14em] uppercase transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Xem tất cả
                      </button>
                    </div>
                  </div>
                )}

                {/* Active filter summary */}
                {hasActiveFilters && (
                  <div className="lumina-no-print flex flex-wrap items-center justify-between gap-3 pt-2 text-[12px] text-[var(--lumina-muted)]">
                    <span>
                      Đang hiển thị{" "}
                      <strong className="text-[var(--lumina-ink)] tabular-nums">
                        {filteredPosts.length}
                      </strong>{" "}
                      khoảnh khắc phù hợp
                    </span>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="min-h-[36px] text-[var(--lumina-accent)] hover:text-[var(--lumina-ink)] uppercase tracking-[0.12em] text-[11px] font-medium cursor-pointer"
                    >
                      Xóa tất cả bộ lọc
                    </button>
                  </div>
                )}
              </div>

              {firestoreError && (
                <div className="bg-[var(--lumina-surface)] border border-[var(--lumina-error)]/40 p-4 text-[13px] text-[var(--lumina-error)]">
                  Không thể đọc dữ liệu Firestore: {firestoreError}
                </div>
              )}

              {isLoadingMoments && cloudMoments.length === 0 ? (
                <div className="py-12 flex items-center justify-center gap-3 text-[13px] text-[var(--lumina-muted)]">
                  <Loader2 className="w-5 h-5 animate-spin text-[var(--lumina-accent)]" />
                  <span>Đang tải khoảnh khắc từ Firebase Firestore...</span>
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-10 sm:p-16 text-center space-y-4">
                  <p className="font-serif text-[28px] text-[var(--lumina-ink)]">
                    Chưa tìm thấy khoảnh khắc nào phù hợp
                  </p>
                  <p className="text-[14px] text-[var(--lumina-muted)] max-w-md mx-auto">
                    Hãy thử thay đổi menu khoảnh khắc hoặc đặt lại bộ lọc hiện tại.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="min-h-[44px] px-6 border border-[var(--lumina-border)] hover:border-[var(--lumina-ink)] text-[11px] tracking-[0.16em] uppercase cursor-pointer"
                      >
                        Hiển thị tất cả
                      </button>
                    )}
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => setIsUploadOpen(true)}
                        className="min-h-[44px] px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.16em] uppercase inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Đăng ảnh mới</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsAuthOpen(true)}
                        className="min-h-[44px] px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.16em] uppercase inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Lock className="w-4 h-4" />
                        <span>Đăng nhập Admin</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div
                  className={
                    appearancePrefs.layout === "masonry"
                      ? "columns-1 lg:columns-2 gap-8"
                      : appearancePrefs.layout === "timeline"
                        ? "max-w-3xl mx-auto space-y-8 relative sm:pl-10 sm:border-l sm:border-[var(--lumina-border)]"
                        : appearancePrefs.layout === "polaroid"
                          ? "grid grid-cols-1 md:grid-cols-2 gap-10 items-start"
                          : "grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
                  }
                >
                  {filteredPosts.map((post, idx) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      revealIndex={idx}
                      featured={
                        appearancePrefs.layout === "editorial" &&
                        idx === 0 &&
                        filteredPosts.length > 1
                      }
                      layoutMode={appearancePrefs.layout}
                      cardTilt={appearancePrefs.effects.cardTilt}
                      isAdmin={isAdmin}
                      isEditMode={isEditMode}
                      isFirebaseAdmin={isFirebaseAdmin}
                      onToggleLike={handleToggleLike}
                      onToggleSave={handleToggleSave}
                      onAddComment={handleAddComment}
                      onDeleteComment={handleDeleteComment}
                      onRequestEdit={(target) => setPostToEdit(target)}
                      onRequestDelete={(target) => setPostToDelete(target)}
                      onOpenLightbox={(target, photoIdx = 0) => {
                        setLightboxInitialPhotoIndex(photoIdx);
                        setLightboxPost(target);
                      }}
                      onOpenPostcard={(target) => setPostcardTarget(target)}
                      onCopySuccess={showToast}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "menus" && (
          <MenusView
            posts={posts}
            onSelectMenu={handleSelectMomentMenu}
            onViewAllFeed={() => {
              resetAllFilters();
              setActiveTab("feed");
              window.setTimeout(() => {
                feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
              }, 80);
            }}
          />
        )}

        {activeTab === "gallery" && (
          <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8 relative z-10">
            <div className="border-b border-[var(--lumina-border)] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <p className="text-[11px] tracking-[0.18em] uppercase text-[var(--lumina-muted)] mb-1.5">
                    {effectiveSiteContent.galleryKicker}
                  </p>
                  <h2 className="font-serif text-[34px] sm:text-[42px] font-normal text-[var(--lumina-ink)] leading-tight">
                    {effectiveSiteContent.galleryTitle} ({savedPosts.length})
                  </h2>
                </div>

                {isAdmin && isEditMode && (
                  <button
                    type="button"
                    onClick={() => openSiteEditor("sections")}
                    className="min-h-[36px] px-3 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Sửa tiêu đề</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("feed")}
                className="min-h-[44px] px-5 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] hover:border-[var(--lumina-ink)] text-[11px] tracking-[0.16em] uppercase text-[var(--lumina-ink)] transition-colors cursor-pointer self-start sm:self-auto"
              >
                Quay lại bảng tin
              </button>
            </div>

            {savedPosts.length === 0 ? (
              <div className="bg-[var(--lumina-surface)] border border-[var(--lumina-border)] p-10 sm:p-16 text-center space-y-4">
                <Bookmark className="w-8 h-8 mx-auto text-[var(--lumina-accent)] stroke-[1.5]" />
                <h3 className="font-serif text-[28px] text-[var(--lumina-ink)]">
                  Bộ sưu tập của bạn đang trống
                </h3>
                <p className="text-[14px] text-[var(--lumina-muted)] max-w-md mx-auto leading-relaxed">
                  Nhấn biểu tượng lưu (dấu trang) ở bất kỳ khoảnh khắc nào trên Bảng tin để lưu
                  vào không gian trưng bày riêng tư này.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("feed")}
                  className="min-h-[44px] px-6 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] hover:text-[var(--lumina-accent-fg)] text-[11px] tracking-[0.16em] uppercase transition-colors cursor-pointer"
                >
                  Khám phá bảng tin
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                {savedPosts.map((post, idx) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    revealIndex={idx}
                    layoutMode={appearancePrefs.layout}
                    cardTilt={appearancePrefs.effects.cardTilt}
                    isAdmin={isAdmin}
                    isEditMode={isEditMode}
                    isFirebaseAdmin={isFirebaseAdmin}
                    onToggleLike={handleToggleLike}
                    onToggleSave={handleToggleSave}
                    onAddComment={handleAddComment}
                    onDeleteComment={handleDeleteComment}
                    onRequestEdit={(target) => setPostToEdit(target)}
                    onRequestDelete={(target) => setPostToDelete(target)}
                    onOpenLightbox={(target, photoIdx = 0) => {
                      setLightboxInitialPhotoIndex(photoIdx);
                      setLightboxPost(target);
                    }}
                    onOpenPostcard={(target) => setPostcardTarget(target)}
                    onCopySuccess={showToast}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === "stats" && (
          <StatsView
            posts={posts}
            siteContent={effectiveSiteContent}
            isAdmin={isAdmin}
            isEditMode={isEditMode}
            onOpenSiteEditor={openSiteEditor}
            onFilterByStyle={handleJumpToStyle}
          />
        )}
      </main>

      {/* Architectural Footer */}
      <footer className="border-t border-[var(--lumina-border)] bg-[var(--lumina-surface)] mt-auto relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[var(--lumina-muted)]">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-[20px] text-[var(--lumina-ink)]">
              {effectiveSiteContent.brandName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{effectiveSiteContent.footerTagline}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3">
            <p>{effectiveSiteContent.footerNote}</p>
            {isAdmin && isEditMode && (
              <button
                type="button"
                onClick={() => openSiteEditor("footer")}
                className="min-h-[34px] px-3 border border-[var(--lumina-accent)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] hover:bg-[var(--lumina-accent)] hover:text-[var(--lumina-accent-fg)] text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>Sửa chân trang</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Thumb-Zone Bottom Sheet for Menu & Lọc */}
      {isFilterDrawerOpen && (
        <div
          className="sm:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Bộ lọc và chuyên mục khoảnh khắc"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFilterDrawerOpen(false);
          }}
        >
          <div className="lumina-modal-panel w-full max-h-[84dvh] bg-[var(--lumina-surface)] border-t border-[var(--lumina-border)] rounded-t-2xl flex flex-col overflow-hidden">
            <div className="w-10 h-1 bg-[var(--lumina-border)] rounded-full mx-auto mt-2.5 shrink-0" />
            <div className="px-4 py-3 border-b border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] flex items-center justify-between gap-3 shrink-0">
              <div>
                <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--lumina-muted)]">
                  Điều hướng nhanh
                </p>
                <h3 className="font-serif text-[22px] text-[var(--lumina-ink)] leading-tight">
                  Menu &amp; Lọc khoảnh khắc
                </h3>
              </div>
              <div className="flex items-center gap-1">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[40px] px-2.5 text-[11px] uppercase tracking-[0.12em] text-[var(--lumina-accent)] font-medium cursor-pointer"
                  >
                    Đặt lại
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  aria-label="Đóng bảng lọc"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--lumina-muted)] hover:text-[var(--lumina-ink)] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Dimension tabs */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
                {(
                  [
                    { key: "all", label: "Tất cả", icon: null },
                    {
                      key: "time",
                      label: "Buổi",
                      icon: <Clock className="w-3.5 h-3.5" />,
                    },
                    {
                      key: "activity",
                      label: "Hoạt động",
                      icon: <Compass className="w-3.5 h-3.5" />,
                    },
                    {
                      key: "location",
                      label: "Địa điểm",
                      icon: <MapPin className="w-3.5 h-3.5" />,
                    },
                    {
                      key: "mood",
                      label: "Sắc thái",
                      icon: <Palette className="w-3.5 h-3.5" />,
                    },
                  ] as {
                    key: MenuDimensionKey;
                    label: string;
                    icon: React.ReactNode;
                  }[]
                ).map((dim) => {
                  const isActive = activeMenuDimension === dim.key;
                  return (
                    <button
                      key={dim.key}
                      type="button"
                      onClick={() => {
                        setActiveMenuDimension(dim.key);
                        if (dim.key === "all") {
                          setSelectedMenuItem(null);
                        }
                      }}
                      className={`min-h-[42px] px-3.5 text-[11px] font-medium tracking-[0.12em] uppercase border transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                        isActive
                          ? "bg-[var(--lumina-btn-bg)] border-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)]"
                          : "bg-[var(--lumina-surface-alt)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                      }`}
                    >
                      {dim.icon}
                      <span>{dim.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Filter Options Grid */}
              {activeMenuDimension === "all" && (
                <div className="grid grid-cols-2 gap-2">
                  {MOOD_FILTERS.map((mood) => {
                    const active =
                      !selectedMenuItem && selectedStyleFilter === mood;
                    return (
                      <button
                        key={mood}
                        type="button"
                        onClick={() => {
                          setSelectedMenuItem(null);
                          setSelectedStyleFilter(mood);
                        }}
                        className={`min-h-[46px] px-3.5 text-[12px] tracking-[0.1em] uppercase border transition-colors cursor-pointer ${
                          active
                            ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                            : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                        }`}
                      >
                        {mood}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeMenuDimension === "time" && (
                <div className="space-y-2">
                  {TIME_OF_DAY_MENUS.map((item) => {
                    const count = posts.filter(
                      (p) => getEffectiveTimeOfDay(p) === item.key
                    ).length;
                    const active =
                      selectedMenuItem?.dimension === "time" &&
                      selectedMenuItem.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSelectedMenuItem(
                            active
                              ? null
                              : {
                                  dimension: "time",
                                  key: item.key,
                                  title: item.title,
                                  subtitle: item.poeticSubtitle,
                                  badgeText: `Thời khắc · ${item.timeRange}`,
                                  predicate: (p) =>
                                    getEffectiveTimeOfDay(p) === item.key,
                                }
                          )
                        }
                        className={`w-full min-h-[48px] px-4 text-[13px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                            : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                        }`}
                      >
                        <span>{item.title}</span>
                        <span
                          className={`tabular-nums text-[12px] ${
                            active ? "opacity-85" : "text-[var(--lumina-muted)]"
                          }`}
                        >
                          {count} bài
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeMenuDimension === "activity" && (
                <div className="grid grid-cols-2 gap-2">
                  {ACTIVITY_MENUS.map((item) => {
                    const count = posts.filter(
                      (p) => p.context === item.key
                    ).length;
                    const active =
                      selectedMenuItem?.dimension === "activity" &&
                      selectedMenuItem.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSelectedMenuItem(
                            active
                              ? null
                              : {
                                  dimension: "activity",
                                  key: item.key,
                                  title: item.title,
                                  subtitle: item.poeticSubtitle,
                                  badgeText: `Hoạt động · ${item.key}`,
                                  predicate: (p) => p.context === item.key,
                                }
                          )
                        }
                        className={`min-h-[48px] px-3.5 text-[12px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                            : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                        }`}
                      >
                        <span className="truncate">{item.title}</span>
                        <span
                          className={`tabular-nums text-[11px] shrink-0 ${
                            active ? "opacity-85" : "text-[var(--lumina-muted)]"
                          }`}
                        >
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeMenuDimension === "location" && (
                <div className="space-y-2">
                  {locationMenus.map((item) => {
                    const count = posts.filter(item.matcher).length;
                    const active =
                      selectedMenuItem?.dimension === "location" &&
                      selectedMenuItem.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSelectedMenuItem(
                            active
                              ? null
                              : {
                                  dimension: "location",
                                  key: item.key,
                                  title: item.title,
                                  subtitle: item.poeticSubtitle,
                                  badgeText:
                                    item.kind === "space"
                                      ? "Không gian"
                                      : "Địa điểm ghi dấu",
                                  predicate: item.matcher,
                                }
                          )
                        }
                        className={`w-full min-h-[48px] px-4 text-[13px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                            : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                        }`}
                      >
                        <span className="truncate">{item.title}</span>
                        <span
                          className={`tabular-nums text-[12px] shrink-0 ${
                            active ? "opacity-85" : "text-[var(--lumina-muted)]"
                          }`}
                        >
                          {count} bài
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeMenuDimension === "mood" && (
                <div className="space-y-2">
                  {MOOD_MENUS.map((item) => {
                    const matcher = (p: MomentPost) =>
                      item.kind === "style"
                        ? p.style === (item.value as CaptionStyle)
                        : p.visualAnalysis.tone === item.value;
                    const count = posts.filter(matcher).length;
                    const active =
                      selectedMenuItem?.dimension === "mood" &&
                      selectedMenuItem.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSelectedMenuItem(
                            active
                              ? null
                              : {
                                  dimension: "mood",
                                  key: item.key,
                                  title: item.title,
                                  subtitle: item.poeticSubtitle,
                                  badgeText:
                                    item.kind === "style"
                                      ? `Phong cách · ${item.value}`
                                      : `Ánh sáng · ${item.value}`,
                                  predicate: matcher,
                                }
                          )
                        }
                        className={`w-full min-h-[48px] px-4 text-[13px] border transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          active
                            ? "bg-[var(--lumina-accent)] border-[var(--lumina-accent)] text-[var(--lumina-accent-fg)]"
                            : "bg-[var(--lumina-surface)] border-[var(--lumina-border)] text-[var(--lumina-ink)]"
                        }`}
                      >
                        <span className="truncate">{item.title}</span>
                        <span
                          className={`tabular-nums text-[12px] shrink-0 ${
                            active ? "opacity-85" : "text-[var(--lumina-muted)]"
                          }`}
                        >
                          {count} bài
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="shrink-0 p-4 border-t border-[var(--lumina-border)] bg-[var(--lumina-surface-alt)] pb-safe flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsFilterDrawerOpen(false);
                  setActiveTab("menus");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="min-h-[46px] px-4 border border-[var(--lumina-border)] bg-[var(--lumina-surface)] text-[var(--lumina-accent)] text-[11px] font-medium tracking-[0.12em] uppercase whitespace-nowrap cursor-pointer"
              >
                Thư viện
              </button>
              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(false)}
                className="flex-1 min-h-[46px] px-5 bg-[var(--lumina-btn-bg)] active:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] text-[11px] font-medium tracking-[0.16em] uppercase cursor-pointer"
              >
                Xem <span className="tabular-nums">{filteredPosts.length}</span> khoảnh khắc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scroll To Top Button with Circular Scroll Progress Ring */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Cuộn lên đầu trang"
          className="lumina-no-print fixed right-4 sm:right-8 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8 z-30 w-12 h-12 bg-[var(--lumina-btn-bg)] hover:bg-[var(--lumina-accent)] text-[var(--lumina-btn-fg)] rounded-full flex items-center justify-center shadow-lg transition-colors cursor-pointer"
        >
          <svg
            className="absolute inset-0 w-12 h-12 -rotate-90 pointer-events-none"
            viewBox="0 0 48 48"
            aria-hidden="true"
          >
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="2"
            />
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke="#C89B6E"
              strokeWidth="2"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              strokeLinecap="butt"
            />
          </svg>
          <ArrowUp className="w-4 h-4 relative z-10" />
        </button>
      )}

      <OfflineIndicator />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="lumina-no-print fixed left-1/2 -translate-x-1/2 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:bottom-8 z-50 bg-[var(--lumina-btn-bg)] text-[var(--lumina-btn-fg)] px-5 py-3 text-[12px] tracking-[0.04em] border border-[var(--lumina-accent)] shadow-xl max-w-[90vw] text-center"
        >
          {toastMessage}
        </div>
      )}

      {/* Modals */}
      <AuthModal
        isOpen={isAuthOpen}
        adminToken={adminToken}
        adminUsername={adminUsername}
        firebaseUser={firebaseUser}
        isFirebaseAdmin={isFirebaseAdmin}
        onClose={() => setIsAuthOpen(false)}
        onAdminAuthenticated={(token, uname, firebaseSynced) => {
          setAdminToken(token);
          setAdminUsername(uname);
          setIsEditMode(true);
          showToast(
            firebaseSynced
              ? `Đã đăng nhập Admin (${uname}) · Đồng bộ đa thiết bị qua Firebase.`
              : `Đã đăng nhập Admin (${uname}) · Lưu trên máy này (chưa bật đồng bộ Cloud).`
          );
        }}
        onFirebaseUserReloaded={() => {
          const verified = Boolean(auth.currentUser?.emailVerified);
          setFirebaseUser(auth.currentUser);
          setFirebaseEmailVerified(verified);
          if (verified && auth.currentUser?.email === ADMIN_EMAIL) {
            setIsEditMode(true);
            showToast("Đã xác minh Firebase thành công · Đồng bộ đa thiết bị đã bật.");
          }
        }}
        onLogout={handleLogout}
      />

      <UploadModal
        isOpen={isUploadOpen}
        isAdmin={isAdmin}
        getAuthToken={getAuthToken}
        firebaseUid={isFirebaseAdmin && firebaseUser ? firebaseUser.uid : null}
        onClose={() => setIsUploadOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLocalPublished={handleLocalCreateMoment}
        onPublished={() => {
          setActiveTab("feed");
          setSelectedStyleFilter("Tất cả");
          setSearchQuery("");
          showToast(
            isFirebaseAdmin
              ? "Đã lưu khoảnh khắc lên Firebase và đồng bộ đa thiết bị."
              : "Đã đăng trên máy này (chưa đồng bộ Cloud sang thiết bị khác)."
          );
          window.setTimeout(() => {
            feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 150);
        }}
      />

      <EditPostModal
        post={postToEdit}
        firebaseUid={isFirebaseAdmin && firebaseUser ? firebaseUser.uid : null}
        isFirebaseAdmin={isFirebaseAdmin}
        getAuthToken={getAuthToken}
        onClose={() => setPostToEdit(null)}
        onOpenAuth={() => {
          setPostToEdit(null);
          setIsAuthOpen(true);
        }}
        onSave={handleEditSave}
      />

      <SiteEditorModal
        isOpen={isSiteEditorOpen}
        isAdmin={isAdmin}
        initialTab={siteEditorTab}
        siteContent={effectiveSiteContent}
        firebaseUid={isFirebaseAdmin && firebaseUser ? firebaseUser.uid : null}
        onClose={() => setIsSiteEditorOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onSaveSiteContent={handleSaveSiteContent}
      />

      {(() => {
        const lightboxCollection =
          activeTab === "gallery" ? savedPosts : filteredPosts;
        const currentIdx = lightboxPost
          ? lightboxCollection.findIndex((p) => p.id === lightboxPost.id)
          : -1;
        const safeIndex = currentIdx >= 0 ? currentIdx : 0;
        return (
          <LightboxModal
            post={lightboxPost}
            initialPhotoIndex={lightboxInitialPhotoIndex}
            currentIndex={safeIndex}
            totalCount={lightboxCollection.length}
            lightboxGlow={appearancePrefs.effects.lightboxGlow}
            ambientSound={ambientSound}
            onChangeAmbientSound={handleChangeAmbientSound}
            onOpenPostcard={(target) => {
              setLightboxPost(null);
              setPostcardTarget(target);
            }}
            onPrev={() => {
              if (lightboxCollection.length <= 1) return;
              const prevIdx =
                (safeIndex - 1 + lightboxCollection.length) %
                lightboxCollection.length;
              setLightboxInitialPhotoIndex(0);
              setLightboxPost(lightboxCollection[prevIdx]);
            }}
            onNext={() => {
              if (lightboxCollection.length <= 1) return;
              const nextIdx = (safeIndex + 1) % lightboxCollection.length;
              setLightboxInitialPhotoIndex(0);
              setLightboxPost(lightboxCollection[nextIdx]);
            }}
            onClose={() => setLightboxPost(null)}
          />
        );
      })()}

      <AppearanceStudioModal
        isOpen={isAppearanceOpen}
        preferences={appearancePrefs}
        ambientSound={ambientSound}
        ambientVolume={ambientVolume}
        postsCount={posts.length}
        onChangePreferences={setAppearancePrefs}
        onChangeAmbientSound={handleChangeAmbientSound}
        onChangeAmbientVolume={handleChangeAmbientVolume}
        onExportBackupJson={handleExportBackupJson}
        onPrintBook={handlePrintBook}
        onClose={() => setIsAppearanceOpen(false)}
      />

      <PostcardModal
        post={postcardTarget}
        brandName={effectiveSiteContent.brandName}
        onClose={() => setPostcardTarget(null)}
        onNotify={showToast}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(postToDelete)}
        captionPreview={postToDelete?.caption ?? ""}
        onCancel={() => setPostToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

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
} from "lucide-react";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { ADMIN_EMAIL, auth } from "./firebase";
import { DEFAULT_SITE_CONTENT, SAMPLE_POSTS } from "./data/samplePosts";
import {
  CaptionStyle,
  CommentItem,
  DetectedContext,
  MomentPost,
  SiteContent,
  SiteEditorTab,
  TabKey,
  VisualAnalysis,
} from "./types";
import {
  addCommentToMomentInFirestore,
  deleteCommentFromMomentInFirestore,
  deleteMomentInFirestore,
  saveSiteContentInFirestore,
  seedSampleMomentsToFirestore,
  subscribeMoments,
  subscribeSiteContent,
  updateMomentInFirestore,
} from "./services/momentService";
import { Header } from "./components/Header";
import { HeroBanner } from "./components/HeroBanner";
import { PostCard } from "./components/PostCard";
import { UploadModal } from "./components/UploadModal";
import { EditPostModal } from "./components/EditPostModal";
import { SiteEditorModal } from "./components/SiteEditorModal";
import { AuthModal } from "./components/AuthModal";
import { LightboxModal } from "./components/LightboxModal";
import { ConfirmDeleteModal } from "./components/ConfirmDeleteModal";
import { StatsView } from "./components/StatsView";

const MOOD_FILTERS: ("Tất cả" | CaptionStyle)[] = [
  "Tất cả",
  "Thơ mộng",
  "Hài hước",
  "Tối giản",
  "Tích cực",
];

const SAVED_IDS_KEY = "lumina_saved_ids_v1";
const LIKED_IDS_KEY = "lumina_liked_ids_v1";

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

export default function App() {
  const feedSectionRef = useRef<HTMLDivElement>(null);

  // Auth states: Admin Bearer token kept strictly in React memory
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Global site content & edit mode
  const [siteContent, setSiteContent] = useState<SiteContent>(
    DEFAULT_SITE_CONTENT
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [isSiteEditorOpen, setIsSiteEditorOpen] = useState(false);
  const [siteEditorTab, setSiteEditorTab] = useState<SiteEditorTab>("hero");

  // Cloud moments + local bookmark/like sets
  const [cloudMoments, setCloudMoments] = useState<MomentPost[]>([]);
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
  const [selectedHashtag, setSelectedHashtag] = useState<string>("");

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
    Boolean(firebaseUser?.emailVerified) &&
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

  // Update browser document title dynamically if brandName changes
  useEffect(() => {
    document.title = `${siteContent.brandName} — ${siteContent.footerTagline}`;
  }, [siteContent.brandName, siteContent.footerTagline]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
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

  // Merge cloud moments (or local sample preview when cloud is empty)
  const posts: MomentPost[] = useMemo(() => {
    const baseList =
      cloudMoments.length > 0
        ? cloudMoments
        : SAMPLE_POSTS.map((p) => ({ ...p, isLocalSample: true }));

    return baseList.map((post) => {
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
  }, [cloudMoments, savedIds, likedIds]);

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

  const savedPosts = useMemo(() => posts.filter((p) => p.isSaved), [posts]);

  const allHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      for (const tag of post.hashtags) {
        const norm = tag.toLowerCase();
        counts.set(norm, (counts.get(norm) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (
        selectedStyleFilter !== "Tất cả" &&
        post.style !== selectedStyleFilter
      ) {
        return false;
      }
      if (selectedHashtag) {
        const hasTag = post.hashtags.some(
          (t) => t.toLowerCase() === selectedHashtag.toLowerCase()
        );
        if (!hasTag) return false;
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
  }, [posts, searchQuery, selectedStyleFilter, selectedHashtag]);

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

  const handleAddComment = async (
    id: string,
    author: string,
    content: string
  ): Promise<CommentItem | null> => {
    if (!isAdmin) return null;
    if (!isFirebaseAdmin || !firebaseUser?.uid) {
      setIsAuthOpen(true);
      showToast("Vui lòng xác thực tài khoản quản trị Firebase để lưu ghi chú.");
      return null;
    }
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
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (!isAdmin || !isFirebaseAdmin) return;
    try {
      await deleteCommentFromMomentInFirestore(postId, commentId);
      showToast("Đã xóa ghi chú.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Không thể xóa ghi chú.");
    }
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
      locationLabel?: string;
      likes?: number;
      visualAnalysis?: VisualAnalysis;
    }
  ) => {
    if (!isAdmin) return;
    const target = posts.find((p) => p.id === postId);
    if (target?.isLocalSample) {
      showToast("Hãy nhấn 'Lưu 4 bài mẫu lên Firebase' trên thanh trên cùng trước khi chỉnh sửa.");
      return;
    }
    if (!isFirebaseAdmin) {
      setIsAuthOpen(true);
      showToast("Vui lòng xác thực tài khoản quản trị Firebase để cập nhật Firestore.");
      return;
    }
    await updateMomentInFirestore(postId, patch);
    showToast("Đã cập nhật khoảnh khắc lên Firestore.");
  };

  const handleSaveSiteContent = async (nextContent: SiteContent) => {
    if (!isAdmin || !isFirebaseAdmin || !firebaseUser?.uid) return;
    await saveSiteContentInFirestore(nextContent, firebaseUser.uid);
    showToast("Đã cập nhật nội dung trang web lên Firestore.");
  };

  const handleConfirmDelete = async () => {
    if (!postToDelete || !isAdmin) return;
    if (postToDelete.isLocalSample) {
      showToast("Bài mẫu trưng bày cục bộ chưa lưu lên Firebase.");
      setPostToDelete(null);
      return;
    }
    if (!isFirebaseAdmin) {
      setPostToDelete(null);
      setIsAuthOpen(true);
      showToast("Vui lòng xác thực tài khoản quản trị Firebase để xóa bài viết.");
      return;
    }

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

  const handleJumpToHashtag = (tag: string) => {
    setSelectedHashtag((curr) =>
      curr.toLowerCase() === tag.toLowerCase() ? "" : tag
    );
    setActiveTab("feed");
    window.setTimeout(() => {
      feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  const handleJumpToStyle = (style: CaptionStyle) => {
    setSelectedStyleFilter(style);
    setActiveTab("feed");
    window.setTimeout(() => {
      feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedStyleFilter !== "Tất cả" ||
    Boolean(selectedHashtag);

  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - scrollProgress);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F3EF] text-[#1C1B19] pb-16 md:pb-0">
      <Header
        activeTab={activeTab}
        siteContent={siteContent}
        isAdmin={isAdmin}
        isEditMode={isEditMode}
        canSeedCloud={cloudMoments.length === 0}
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
      />

      <main className="flex-1">
        {activeTab === "feed" && (
          <>
            <HeroBanner
              siteContent={siteContent}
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
              className="max-w-7xl mx-auto px-4 sm:px-8 pt-10 sm:pt-14 pb-16 space-y-8"
            >
              <div className="border-b border-[#E2DDD5] pb-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C8275] mb-1.5">
                        {siteContent.feedKicker}
                      </p>
                      <h2 className="font-serif text-[32px] sm:text-[40px] font-normal text-[#1C1B19] leading-none">
                        {siteContent.feedTitle}
                      </h2>
                    </div>

                    {isAdmin && isEditMode && (
                      <button
                        type="button"
                        onClick={() => openSiteEditor("sections")}
                        className="min-h-[36px] px-3 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Sửa tiêu đề</span>
                      </button>
                    )}
                  </div>

                  {/* Search Box */}
                  <div className="relative w-full md:w-80">
                    <Search className="w-4 h-4 text-[#8C8275] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm caption, ngữ cảnh, #hashtag..."
                      aria-label="Tìm kiếm khoảnh khắc"
                      className="w-full min-h-[44px] pl-10 pr-10 bg-white border border-[#E2DDD5] text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Xóa từ khóa tìm kiếm"
                        className="min-h-[44px] min-w-[44px] absolute right-0 top-1/2 -translate-y-1/2 flex items-center justify-center text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Mood Style Filter Buttons (horizontal swipeable rail on mobile) */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
                  <div className="flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                    {MOOD_FILTERS.map((mood) => {
                      const active = selectedStyleFilter === mood;
                      return (
                        <button
                          key={mood}
                          type="button"
                          onClick={() => setSelectedStyleFilter(mood)}
                          className={`min-h-[44px] px-4 text-[11px] font-medium tracking-[0.14em] uppercase border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? "bg-[#1C1B19] border-[#1C1B19] text-white"
                              : "bg-white border-[#E2DDD5] text-[#1C1B19] hover:border-[#8A6B49]"
                          }`}
                        >
                          {mood}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Hashtag Selector (horizontal swipeable rail on mobile) */}
                  {allHashtags.length > 0 && (
                    <div className="flex flex-nowrap sm:flex-wrap items-center gap-x-3.5 gap-y-1 text-[12px] overflow-x-auto no-scrollbar pb-1 sm:pb-0 -mx-4 px-4 sm:mx-0 sm:px-0">
                      <span className="text-[10px] tracking-[0.14em] uppercase text-[#8C8275] shrink-0">
                        Thẻ:
                      </span>
                      {allHashtags.map((tag) => {
                        const isTagActive =
                          selectedHashtag.toLowerCase() === tag.toLowerCase();
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleJumpToHashtag(tag)}
                            className={`min-h-[40px] py-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              isTagActive
                                ? "text-[#8A6B49] font-semibold underline underline-offset-4"
                                : "text-[#8C8275] hover:text-[#1C1B19]"
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Active filter summary */}
                {hasActiveFilters && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[12px] text-[#8C8275]">
                    <span>
                      Đang hiển thị{" "}
                      <strong className="text-[#1C1B19] tabular-nums">
                        {filteredPosts.length}
                      </strong>{" "}
                      khoảnh khắc phù hợp
                      {selectedHashtag ? ` với ${selectedHashtag}` : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedStyleFilter("Tất cả");
                        setSelectedHashtag("");
                      }}
                      className="min-h-[36px] text-[#8A6B49] hover:text-[#1C1B19] uppercase tracking-[0.12em] text-[11px] font-medium cursor-pointer"
                    >
                      Xóa tất cả bộ lọc
                    </button>
                  </div>
                )}
              </div>

              {firestoreError && (
                <div className="bg-white border border-[#8B2E2E]/40 p-4 text-[13px] text-[#8B2E2E]">
                  Không thể đọc dữ liệu Firestore: {firestoreError}
                </div>
              )}

              {isLoadingMoments && cloudMoments.length === 0 ? (
                <div className="py-12 flex items-center justify-center gap-3 text-[13px] text-[#8C8275]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#8A6B49]" />
                  <span>Đang tải khoảnh khắc từ Firebase Firestore...</span>
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="bg-white border border-[#E2DDD5] p-10 sm:p-16 text-center space-y-4">
                  <p className="font-serif text-[28px] text-[#1C1B19]">
                    Chưa tìm thấy khoảnh khắc nào phù hợp
                  </p>
                  <p className="text-[14px] text-[#8C8275] max-w-md mx-auto">
                    Hãy thử thay đổi từ khóa tìm kiếm hoặc đặt lại bộ lọc tâm trạng.
                  </p>
                  <div className="pt-2 flex flex-wrap justify-center gap-3">
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery("");
                          setSelectedStyleFilter("Tất cả");
                          setSelectedHashtag("");
                        }}
                        className="min-h-[44px] px-6 border border-[#E2DDD5] hover:border-[#1C1B19] text-[11px] tracking-[0.16em] uppercase cursor-pointer"
                      >
                        Hiển thị tất cả
                      </button>
                    )}
                    {isAdmin ? (
                      <button
                        type="button"
                        onClick={() => setIsUploadOpen(true)}
                        className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] tracking-[0.16em] uppercase inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Đăng ảnh mới</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setIsAuthOpen(true)}
                        className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] tracking-[0.16em] uppercase inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Lock className="w-4 h-4" />
                        <span>Đăng nhập Admin</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
                  {filteredPosts.map((post, idx) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      revealIndex={idx}
                      featured={idx === 0 && filteredPosts.length > 1}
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
                      onSelectHashtag={handleJumpToHashtag}
                      onCopySuccess={showToast}
                    />
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === "gallery" && (
          <section className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-14 space-y-8">
            <div className="border-b border-[#E2DDD5] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <p className="text-[11px] tracking-[0.18em] uppercase text-[#8C8275] mb-1.5">
                    {siteContent.galleryKicker}
                  </p>
                  <h2 className="font-serif text-[34px] sm:text-[42px] font-normal text-[#1C1B19] leading-tight">
                    {siteContent.galleryTitle} ({savedPosts.length})
                  </h2>
                </div>

                {isAdmin && isEditMode && (
                  <button
                    type="button"
                    onClick={() => openSiteEditor("sections")}
                    className="min-h-[36px] px-3 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Sửa tiêu đề</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setActiveTab("feed")}
                className="min-h-[44px] px-5 border border-[#E2DDD5] bg-white hover:border-[#1C1B19] text-[11px] tracking-[0.16em] uppercase text-[#1C1B19] transition-colors cursor-pointer self-start sm:self-auto"
              >
                Quay lại bảng tin
              </button>
            </div>

            {savedPosts.length === 0 ? (
              <div className="bg-white border border-[#E2DDD5] p-10 sm:p-16 text-center space-y-4">
                <Bookmark className="w-8 h-8 mx-auto text-[#8A6B49] stroke-[1.5]" />
                <h3 className="font-serif text-[28px] text-[#1C1B19]">
                  Bộ sưu tập của bạn đang trống
                </h3>
                <p className="text-[14px] text-[#8C8275] max-w-md mx-auto leading-relaxed">
                  Nhấn biểu tượng lưu (dấu trang) ở bất kỳ khoảnh khắc nào trên Bảng tin để lưu
                  vào không gian trưng bày riêng tư này.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("feed")}
                  className="min-h-[44px] px-6 bg-[#1C1B19] hover:bg-[#8A6B49] text-white text-[11px] tracking-[0.16em] uppercase transition-colors cursor-pointer"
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
                    onSelectHashtag={handleJumpToHashtag}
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
            siteContent={siteContent}
            isAdmin={isAdmin}
            isEditMode={isEditMode}
            onOpenSiteEditor={openSiteEditor}
            onFilterByHashtag={handleJumpToHashtag}
            onFilterByStyle={handleJumpToStyle}
          />
        )}
      </main>

      {/* Architectural Footer */}
      <footer className="border-t border-[#E2DDD5] bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#8C8275]">
          <div className="flex items-center gap-2.5">
            <span className="font-serif text-[20px] text-[#1C1B19]">
              {siteContent.brandName}
            </span>
            <span aria-hidden="true">·</span>
            <span>{siteContent.footerTagline}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3">
            <p>{siteContent.footerNote}</p>
            {isAdmin && isEditMode && (
              <button
                type="button"
                onClick={() => openSiteEditor("footer")}
                className="min-h-[34px] px-3 border border-[#8A6B49] bg-white text-[#8A6B49] hover:bg-[#8A6B49] hover:text-white text-[10px] tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Pencil className="w-3 h-3" />
                <span>Sửa chân trang</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Scroll To Top Button with Circular Scroll Progress Ring */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Cuộn lên đầu trang"
          className="fixed right-4 sm:right-8 bottom-20 md:bottom-8 z-30 w-12 h-12 bg-[#1C1B19] hover:bg-[#8A6B49] text-white rounded-full flex items-center justify-center shadow-lg transition-colors cursor-pointer"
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

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 md:bottom-8 z-50 bg-[#1C1B19] text-white px-5 py-3 text-[12px] tracking-[0.04em] border border-[#8A6B49] shadow-xl max-w-[90vw] text-center"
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
        onClose={() => setIsAuthOpen(false)}
        onAdminAuthenticated={(token, uname) => {
          setAdminToken(token);
          setAdminUsername(uname);
          setIsEditMode(true);
          showToast(`Đã đăng nhập quyền Admin (${uname}) và bật chế độ sửa trang.`);
        }}
        onLogout={handleLogout}
      />

      <UploadModal
        isOpen={isUploadOpen}
        getAuthToken={getAuthToken}
        firebaseUid={isFirebaseAdmin && firebaseUser ? firebaseUser.uid : null}
        onClose={() => setIsUploadOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onPublished={() => {
          setActiveTab("feed");
          setSelectedStyleFilter("Tất cả");
          setSelectedHashtag("");
          setSearchQuery("");
          showToast("Đã lưu khoảnh khắc lên Firebase và đồng bộ đa thiết bị.");
          window.setTimeout(() => {
            feedSectionRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 150);
        }}
      />

      <EditPostModal
        post={postToEdit}
        firebaseUid={isFirebaseAdmin && firebaseUser ? firebaseUser.uid : null}
        onClose={() => setPostToEdit(null)}
        onSave={handleEditSave}
      />

      <SiteEditorModal
        isOpen={isSiteEditorOpen}
        initialTab={siteEditorTab}
        siteContent={siteContent}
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

      <ConfirmDeleteModal
        isOpen={Boolean(postToDelete)}
        captionPreview={postToDelete?.caption ?? ""}
        onCancel={() => setPostToDelete(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

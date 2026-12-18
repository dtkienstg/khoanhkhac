import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { db, handleFirestoreError, OperationType, storage } from "../firebase";
import {
  DEFAULT_SITE_CONTENT,
  normalizeAssetUrl,
  SAMPLE_POSTS,
} from "../data/samplePosts";
import {
  CaptionStyle,
  CommentItem,
  DetectedContext,
  GeoCoordinates,
  MomentPost,
  SiteContent,
  TimeOfDayKey,
  VisualAnalysis,
} from "../types";

const MOMENTS_COLLECTION = "moments";
const SETTINGS_COLLECTION = "settings";
const SITE_SETTING_DOC_ID = "site";

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    val &&
    typeof val === "object" &&
    "toDate" in val &&
    typeof (val as { toDate: () => Date }).toDate === "function"
  ) {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const mimeMatch = /:([^;]+);/.exec(parts[0] || "");
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const binary = atob(parts[1] || "");
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function compactDataUrlForFirestore(
  dataUrl: string,
  maxChars = 540000
): Promise<string> {
  if (dataUrl.length <= maxChars) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const steps: { maxDim: number; quality: number }[] = [
        { maxDim: 1000, quality: 0.72 },
        { maxDim: 820, quality: 0.66 },
        { maxDim: 680, quality: 0.6 },
        { maxDim: 540, quality: 0.54 },
        { maxDim: 440, quality: 0.48 },
        { maxDim: 360, quality: 0.42 },
      ];
      for (const step of steps) {
        const scale = Math.min(1, step.maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const candidate = canvas.toDataURL("image/jpeg", step.quality);
        if (candidate.length <= maxChars || step === steps[steps.length - 1]) {
          resolve(candidate);
          return;
        }
      }
      resolve(dataUrl.slice(0, maxChars));
    };
    img.onerror = () => resolve(dataUrl.slice(0, maxChars));
    img.src = dataUrl;
  });
}

function sanitizeHashtags(tags: string[]): string[] {
  return tags
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .map((t) => t.slice(0, 60))
    .slice(0, 10);
}

function sanitizeVisualAnalysis(va: VisualAnalysis): VisualAnalysis {
  const clean: VisualAnalysis = {
    brightness: Math.max(0, Math.min(100, Math.round(va.brightness))),
    brightnessLabel: (va.brightnessLabel || "Trung tính").slice(0, 40),
    tone: va.tone,
    dominantColors: [
      (va.dominantColors[0] || "#8A6B49").slice(0, 16),
      (va.dominantColors[1] || "#C5BEB4").slice(0, 16),
      (va.dominantColors[2] || "#2E2B27").slice(0, 16),
    ],
  };
  if (va.visualNote && va.visualNote.trim()) {
    clean.visualNote = va.visualNote.trim().slice(0, 300);
  }
  return clean;
}

export function subscribeMoments(
  isAdminCloud: boolean,
  savedIds: Set<string>,
  likedIds: Set<string>,
  onData: (posts: MomentPost[]) => void,
  onError: (err: Error) => void
): () => void {
  const momentsCol = collection(db, MOMENTS_COLLECTION);
  const q = isAdminCloud
    ? query(momentsCol, limit(50))
    : query(momentsCol, where("isPublished", "==", true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: MomentPost[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const id = typeof d.id === "string" ? d.id : docSnap.id;
        const primaryUrl = normalizeAssetUrl(String(d.imageUrl || ""));
        const normalizedGallery = Array.isArray(d.imageUrls)
          ? d.imageUrls
              .map((u) => normalizeAssetUrl(String(u || "")))
              .filter(Boolean)
          : [];
        const imageUrls =
          normalizedGallery.length > 0
            ? normalizedGallery
            : primaryUrl
              ? [primaryUrl]
              : [];
        const imageUrl = primaryUrl || imageUrls[0] || "";
        const storagePaths = Array.isArray(d.storagePaths)
          ? d.storagePaths.map(String).filter(Boolean)
          : undefined;

        const rawCoords = d.coordinates as
          | { lat?: unknown; lng?: unknown }
          | undefined;
        const coordinates: GeoCoordinates | undefined =
          rawCoords &&
          typeof rawCoords.lat === "number" &&
          typeof rawCoords.lng === "number" &&
          rawCoords.lat >= -90 &&
          rawCoords.lat <= 90 &&
          rawCoords.lng >= -180 &&
          rawCoords.lng <= 180
            ? { lat: rawCoords.lat, lng: rawCoords.lng }
            : undefined;

        const capturedAt =
          typeof d.capturedAt === "string" &&
          !Number.isNaN(new Date(d.capturedAt).getTime())
            ? d.capturedAt
            : undefined;

        return {
          id,
          imageUrl,
          imageUrls,
          storagePath:
            typeof d.storagePath === "string" ? d.storagePath : undefined,
          storagePaths,
          caption: String(d.caption || ""),
          hashtags: Array.isArray(d.hashtags) ? d.hashtags.map(String) : [],
          style: (d.style as CaptionStyle) || "Thơ mộng",
          context: (d.context as DetectedContext) || "Đời thường",
          timeOfDay:
            d.timeOfDay === "ban-mai" ||
            d.timeOfDay === "giua-trua" ||
            d.timeOfDay === "hoang-hon" ||
            d.timeOfDay === "dem-tinh"
              ? (d.timeOfDay as TimeOfDayKey)
              : undefined,
          capturedAt,
          locationLabel:
            typeof d.locationLabel === "string" && d.locationLabel.trim()
              ? d.locationLabel
              : undefined,
          coordinates,
          likes: typeof d.likes === "number" ? d.likes : 0,
          isLiked: likedIds.has(id),
          isSaved: savedIds.has(id),
          isPublished: d.isPublished !== false,
          authorUid: typeof d.authorUid === "string" ? d.authorUid : undefined,
          createdAt: toIsoString(d.createdAt),
          updatedAt: d.updatedAt ? toIsoString(d.updatedAt) : undefined,
          comments: [],
          visualAnalysis: (d.visualAnalysis as VisualAnalysis) || {
            brightness: 55,
            brightnessLabel: "Trung tính",
            tone: "Tông trung tính",
            dominantColors: ["#8A6B49", "#C5BEB4", "#2E2B27"],
          },
          isLocalSample: false,
        };
      });

      items.sort(
        (a, b) =>
          new Date(b.capturedAt || b.createdAt).getTime() -
          new Date(a.capturedAt || a.createdAt).getTime()
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, MOMENTS_COLLECTION);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeSiteContent(
  onData: (content: SiteContent) => void
): () => void {
  const q = query(
    collection(db, SETTINGS_COLLECTION),
    where("isPublished", "==", true),
    limit(1)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const siteDoc = snapshot.docs.find((d) => d.id === SITE_SETTING_DOC_ID);
      if (!siteDoc) {
        onData(DEFAULT_SITE_CONTENT);
        return;
      }
      const d = siteDoc.data();
      const normalizedHero =
        typeof d.heroImageUrl === "string" && d.heroImageUrl.trim()
          ? normalizeAssetUrl(d.heroImageUrl)
          : "";
      onData({
        brandName:
          typeof d.brandName === "string" && d.brandName.trim()
            ? d.brandName
            : DEFAULT_SITE_CONTENT.brandName,
        utilityBarText:
          typeof d.utilityBarText === "string" && d.utilityBarText.trim()
            ? d.utilityBarText
            : DEFAULT_SITE_CONTENT.utilityBarText,
        heroImageUrl: normalizedHero || DEFAULT_SITE_CONTENT.heroImageUrl,
        heroKicker:
          typeof d.heroKicker === "string" && d.heroKicker.trim()
            ? d.heroKicker
            : DEFAULT_SITE_CONTENT.heroKicker,
        heroTitle:
          typeof d.heroTitle === "string" && d.heroTitle.trim()
            ? d.heroTitle
            : DEFAULT_SITE_CONTENT.heroTitle,
        heroDescription:
          typeof d.heroDescription === "string" && d.heroDescription.trim()
            ? d.heroDescription
            : DEFAULT_SITE_CONTENT.heroDescription,
        heroSecondaryCta:
          typeof d.heroSecondaryCta === "string" && d.heroSecondaryCta.trim()
            ? d.heroSecondaryCta
            : DEFAULT_SITE_CONTENT.heroSecondaryCta,
        marqueeItems:
          Array.isArray(d.marqueeItems) && d.marqueeItems.length > 0
            ? d.marqueeItems.map(String).slice(0, 6)
            : DEFAULT_SITE_CONTENT.marqueeItems,
        feedKicker:
          typeof d.feedKicker === "string" && d.feedKicker.trim()
            ? d.feedKicker
            : DEFAULT_SITE_CONTENT.feedKicker,
        feedTitle:
          typeof d.feedTitle === "string" && d.feedTitle.trim()
            ? d.feedTitle
            : DEFAULT_SITE_CONTENT.feedTitle,
        galleryKicker:
          typeof d.galleryKicker === "string" && d.galleryKicker.trim()
            ? d.galleryKicker
            : DEFAULT_SITE_CONTENT.galleryKicker,
        galleryTitle:
          typeof d.galleryTitle === "string" && d.galleryTitle.trim()
            ? d.galleryTitle
            : DEFAULT_SITE_CONTENT.galleryTitle,
        statsKicker:
          typeof d.statsKicker === "string" && d.statsKicker.trim()
            ? d.statsKicker
            : DEFAULT_SITE_CONTENT.statsKicker,
        statsTitle:
          typeof d.statsTitle === "string" && d.statsTitle.trim()
            ? d.statsTitle
            : DEFAULT_SITE_CONTENT.statsTitle,
        footerTagline:
          typeof d.footerTagline === "string" && d.footerTagline.trim()
            ? d.footerTagline
            : DEFAULT_SITE_CONTENT.footerTagline,
        footerNote:
          typeof d.footerNote === "string" && d.footerNote.trim()
            ? d.footerNote
            : DEFAULT_SITE_CONTENT.footerNote,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SETTINGS_COLLECTION);
      } catch {
        onData(DEFAULT_SITE_CONTENT);
      }
    }
  );
}

export async function saveSiteContentInFirestore(
  content: SiteContent,
  uid: string
): Promise<void> {
  const path = `${SETTINGS_COLLECTION}/${SITE_SETTING_DOC_ID}`;
  try {
    const cleanMarquee = content.marqueeItems
      .map((m) => m.trim().slice(0, 100))
      .filter(Boolean)
      .slice(0, 6);

    await setDoc(doc(db, SETTINGS_COLLECTION, SITE_SETTING_DOC_ID), {
      id: SITE_SETTING_DOC_ID,
      isPublished: true,
      brandName: (content.brandName.trim() || DEFAULT_SITE_CONTENT.brandName).slice(0, 60),
      utilityBarText: (
        content.utilityBarText.trim() || DEFAULT_SITE_CONTENT.utilityBarText
      ).slice(0, 160),
      heroImageUrl: (
        content.heroImageUrl.trim() || DEFAULT_SITE_CONTENT.heroImageUrl
      ).slice(0, 650000),
      heroKicker: (content.heroKicker.trim() || DEFAULT_SITE_CONTENT.heroKicker).slice(
        0,
        160
      ),
      heroTitle: (content.heroTitle.trim() || DEFAULT_SITE_CONTENT.heroTitle).slice(
        0,
        240
      ),
      heroDescription: (
        content.heroDescription.trim() || DEFAULT_SITE_CONTENT.heroDescription
      ).slice(0, 500),
      heroSecondaryCta: (
        content.heroSecondaryCta.trim() || DEFAULT_SITE_CONTENT.heroSecondaryCta
      ).slice(0, 60),
      marqueeItems:
        cleanMarquee.length > 0 ? cleanMarquee : DEFAULT_SITE_CONTENT.marqueeItems,
      feedKicker: (content.feedKicker.trim() || DEFAULT_SITE_CONTENT.feedKicker).slice(
        0,
        120
      ),
      feedTitle: (content.feedTitle.trim() || DEFAULT_SITE_CONTENT.feedTitle).slice(
        0,
        160
      ),
      galleryKicker: (
        content.galleryKicker.trim() || DEFAULT_SITE_CONTENT.galleryKicker
      ).slice(0, 120),
      galleryTitle: (
        content.galleryTitle.trim() || DEFAULT_SITE_CONTENT.galleryTitle
      ).slice(0, 160),
      statsKicker: (
        content.statsKicker.trim() || DEFAULT_SITE_CONTENT.statsKicker
      ).slice(0, 120),
      statsTitle: (content.statsTitle.trim() || DEFAULT_SITE_CONTENT.statsTitle).slice(
        0,
        160
      ),
      footerTagline: (
        content.footerTagline.trim() || DEFAULT_SITE_CONTENT.footerTagline
      ).slice(0, 160),
      footerNote: (content.footerNote.trim() || DEFAULT_SITE_CONTENT.footerNote).slice(
        0,
        240
      ),
      updatedByUid: uid.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadMomentImageToStorage(
  dataUrl: string,
  momentId: string,
  uid: string
): Promise<{ imageUrl: string; storagePath?: string }> {
  const storagePath = `moments/${uid}/${momentId}.jpg`;
  try {
    const fileRef = ref(storage, storagePath);
    const blob = dataUrlToBlob(dataUrl);
    await uploadBytes(fileRef, blob, {
      contentType: "image/jpeg",
      cacheControl: "public,max-age=31536000",
    });
    const imageUrl = await getDownloadURL(fileRef);
    return { imageUrl, storagePath };
  } catch {
    // Fallback to compact JPEG stored directly in Firestore if Storage bucket rules deny upload
    const compactUrl = await compactDataUrlForFirestore(dataUrl, 540000);
    return { imageUrl: compactUrl };
  }
}

export interface MediaDraftItem {
  src: string;
  storagePath?: string;
}

export async function resolveMomentMediaForSave(
  items: MediaDraftItem[],
  momentId: string,
  uid: string
): Promise<{
  imageUrl: string;
  imageUrls: string[];
  storagePath?: string;
  storagePaths: string[];
}> {
  const capped = items.slice(0, 8);
  const stamp = Date.now();

  const resolvedSlots: {
    url: string;
    storagePath?: string;
    needsFallbackCompact: boolean;
  }[] = await Promise.all(
    capped.map(async (item, idx) => {
      if (!item.src.startsWith("data:")) {
        return {
          url: item.src,
          storagePath: item.storagePath,
          needsFallbackCompact: false,
        };
      }

      const storagePath = `moments/${uid}/${momentId}_${idx}_${stamp}.jpg`;
      try {
        const fileRef = ref(storage, storagePath);
        const blob = dataUrlToBlob(item.src);
        await uploadBytes(fileRef, blob, {
          contentType: "image/jpeg",
          cacheControl: "public,max-age=31536000",
        });
        const downloadUrl = await getDownloadURL(fileRef);
        return {
          url: downloadUrl,
          storagePath,
          needsFallbackCompact: false,
        };
      } catch {
        return {
          url: item.src,
          needsFallbackCompact: true,
        };
      }
    })
  );

  const fallbackCount = resolvedSlots.filter((s) => s.needsFallbackCompact).length;
  // Keep combined inline fallback images safely under Firestore's 1MB doc limit
  const perImageBudget =
    fallbackCount <= 1
      ? 520000
      : Math.max(55000, Math.floor(480000 / fallbackCount));

  const finalUrls = await Promise.all(
    resolvedSlots.map(async (slot) =>
      slot.needsFallbackCompact
        ? compactDataUrlForFirestore(slot.url, perImageBudget)
        : slot.url
    )
  );

  const finalStoragePaths = resolvedSlots
    .map((s) => s.storagePath)
    .filter((p): p is string => Boolean(p));

  return {
    imageUrl: finalUrls[0] || "",
    imageUrls: finalUrls.filter(Boolean),
    storagePath: finalStoragePaths[0],
    storagePaths: finalStoragePaths,
  };
}

export async function uploadHeroImageToStorage(
  dataUrl: string,
  uid: string
): Promise<string> {
  const storagePath = `site/${uid}/hero_${Date.now()}.jpg`;
  try {
    const fileRef = ref(storage, storagePath);
    const blob = dataUrlToBlob(dataUrl);
    await uploadBytes(fileRef, blob, {
      contentType: "image/jpeg",
      cacheControl: "public,max-age=31536000",
    });
    return await getDownloadURL(fileRef);
  } catch {
    return compactDataUrlForFirestore(dataUrl, 540000);
  }
}

export interface CreateMomentInput {
  id: string;
  imageUrl: string;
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
  coordinates?: GeoCoordinates;
  likes?: number;
  visualAnalysis: VisualAnalysis;
  authorUid: string;
}

function sanitizeCoordinates(
  coords?: GeoCoordinates | null
): GeoCoordinates | undefined {
  if (!coords) return undefined;
  if (
    typeof coords.lat !== "number" ||
    typeof coords.lng !== "number" ||
    Number.isNaN(coords.lat) ||
    Number.isNaN(coords.lng) ||
    coords.lat < -90 ||
    coords.lat > 90 ||
    coords.lng < -180 ||
    coords.lng > 180
  ) {
    return undefined;
  }
  return {
    lat: Number(coords.lat.toFixed(5)),
    lng: Number(coords.lng.toFixed(5)),
  };
}

export async function createMomentInFirestore(
  input: CreateMomentInput
): Promise<void> {
  const path = `${MOMENTS_COLLECTION}/${input.id}`;
  try {
    const normalizedUrls = (
      input.imageUrls && input.imageUrls.length > 0
        ? input.imageUrls
        : [input.imageUrl]
    )
      .filter(Boolean)
      .slice(0, 8)
      .map((u) => u.slice(0, 650000));

    const payload: Record<string, unknown> = {
      id: input.id.slice(0, 128),
      imageUrl: (normalizedUrls[0] || input.imageUrl).slice(0, 650000),
      imageUrls: normalizedUrls,
      caption: input.caption.trim().slice(0, 1000),
      hashtags: sanitizeHashtags(input.hashtags),
      style: input.style,
      context: input.context,
      likes:
        typeof input.likes === "number" && input.likes >= 0
          ? Math.floor(input.likes)
          : 0,
      isPublished: true,
      authorUid: input.authorUid.slice(0, 128),
      visualAnalysis: sanitizeVisualAnalysis(input.visualAnalysis),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (input.timeOfDay) {
      payload.timeOfDay = input.timeOfDay;
    }
    if (input.capturedAt && !Number.isNaN(new Date(input.capturedAt).getTime())) {
      payload.capturedAt = input.capturedAt.slice(0, 40);
    }
    if (input.storagePath) {
      payload.storagePath = input.storagePath.slice(0, 256);
    }
    if (input.storagePaths && input.storagePaths.length > 0) {
      payload.storagePaths = input.storagePaths
        .slice(0, 8)
        .map((p) => p.slice(0, 256));
    }
    if (input.locationLabel && input.locationLabel.trim()) {
      payload.locationLabel = input.locationLabel.trim().slice(0, 120);
    }
    const cleanCoords = sanitizeCoordinates(input.coordinates);
    if (cleanCoords) {
      payload.coordinates = cleanCoords;
    }

    await setDoc(doc(db, MOMENTS_COLLECTION, input.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface UpdateMomentInput {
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
}

export async function updateMomentInFirestore(
  momentId: string,
  patch: UpdateMomentInput
): Promise<void> {
  const path = `${MOMENTS_COLLECTION}/${momentId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      caption: patch.caption.trim().slice(0, 1000),
      hashtags: sanitizeHashtags(patch.hashtags),
      style: patch.style,
      context: patch.context,
      locationLabel: (patch.locationLabel ?? "").trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (patch.timeOfDay) {
      updatePayload.timeOfDay = patch.timeOfDay;
    }
    if (patch.capturedAt && !Number.isNaN(new Date(patch.capturedAt).getTime())) {
      updatePayload.capturedAt = patch.capturedAt.slice(0, 40);
    }
    if (patch.coordinates === null) {
      updatePayload.coordinates = deleteField();
    } else {
      const cleanCoords = sanitizeCoordinates(patch.coordinates);
      if (cleanCoords) {
        updatePayload.coordinates = cleanCoords;
      }
    }
    if (patch.imageUrls && patch.imageUrls.length > 0) {
      const cleanedUrls = patch.imageUrls
        .filter(Boolean)
        .slice(0, 8)
        .map((u) => u.slice(0, 650000));
      updatePayload.imageUrls = cleanedUrls;
      updatePayload.imageUrl = cleanedUrls[0];
    } else if (patch.imageUrl) {
      updatePayload.imageUrl = patch.imageUrl.slice(0, 650000);
    }
    if (patch.storagePath) {
      updatePayload.storagePath = patch.storagePath.slice(0, 256);
    }
    if (patch.storagePaths) {
      updatePayload.storagePaths = patch.storagePaths
        .slice(0, 8)
        .map((p) => p.slice(0, 256));
    }
    if (typeof patch.likes === "number" && patch.likes >= 0) {
      updatePayload.likes = Math.floor(patch.likes);
    }
    if (patch.visualAnalysis) {
      updatePayload.visualAnalysis = sanitizeVisualAnalysis(patch.visualAnalysis);
    }
    await updateDoc(doc(db, MOMENTS_COLLECTION, momentId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMomentInFirestore(
  momentId: string,
  storagePath?: string,
  storagePaths?: string[]
): Promise<void> {
  const path = `${MOMENTS_COLLECTION}/${momentId}`;
  try {
    await deleteDoc(doc(db, MOMENTS_COLLECTION, momentId));
    const pathsToDelete = Array.from(
      new Set([storagePath, ...(storagePaths ?? [])].filter((p): p is string => Boolean(p)))
    );
    await Promise.all(
      pathsToDelete.map(async (p) => {
        try {
          await deleteObject(ref(storage, p));
        } catch {
          // Best-effort Storage cleanup
        }
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedSampleMomentsToFirestore(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const sample of SAMPLE_POSTS) {
      const refDoc = doc(db, MOMENTS_COLLECTION, sample.id);
      const payload: Record<string, unknown> = {
        id: sample.id,
        imageUrl: sample.imageUrl,
        imageUrls: sample.imageUrls ?? [sample.imageUrl],
        caption: sample.caption.slice(0, 1000),
        hashtags: sanitizeHashtags(sample.hashtags),
        style: sample.style,
        context: sample.context,
        likes: sample.likes,
        isPublished: true,
        authorUid: uid,
        visualAnalysis: sanitizeVisualAnalysis(sample.visualAnalysis),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (sample.timeOfDay) {
        payload.timeOfDay = sample.timeOfDay;
      }
      if (sample.createdAt) {
        payload.capturedAt = sample.createdAt;
      }
      if (sample.locationLabel) {
        payload.locationLabel = sample.locationLabel.slice(0, 120);
      }
      if (sample.coordinates) {
        payload.coordinates = sanitizeCoordinates(sample.coordinates);
      }
      batch.set(refDoc, payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, MOMENTS_COLLECTION);
  }
}

export async function fetchCommentsForMoment(
  momentId: string
): Promise<CommentItem[]> {
  const path = `${MOMENTS_COLLECTION}/${momentId}/comments`;
  try {
    const q = query(
      collection(db, MOMENTS_COLLECTION, momentId, "comments"),
      limit(50)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: typeof data.id === "string" ? data.id : d.id,
        author: String(data.author || "Admin"),
        content: String(data.content || ""),
        createdAt: toIsoString(data.createdAt),
        authorUid:
          typeof data.authorUid === "string" ? data.authorUid : undefined,
      };
    });
    items.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCommentToMomentInFirestore(
  momentId: string,
  author: string,
  content: string,
  uid: string
): Promise<CommentItem> {
  const commentId = `cmt_${Date.now()}`;
  const path = `${MOMENTS_COLLECTION}/${momentId}/comments/${commentId}`;
  try {
    const cleanAuthor = (author.trim() || "Admin").slice(0, 80);
    const cleanContent = content.trim().slice(0, 500);
    await setDoc(doc(db, MOMENTS_COLLECTION, momentId, "comments", commentId), {
      id: commentId,
      author: cleanAuthor,
      content: cleanContent,
      authorUid: uid.slice(0, 128),
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      author: cleanAuthor,
      content: cleanContent,
      createdAt: new Date().toISOString(),
      authorUid: uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCommentFromMomentInFirestore(
  momentId: string,
  commentId: string
): Promise<void> {
  const path = `${MOMENTS_COLLECTION}/${momentId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, MOMENTS_COLLECTION, momentId, "comments", commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

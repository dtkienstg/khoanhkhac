import {
  CaptionStyle,
  ContextCategory,
  DetectedContext,
  MomentPost,
  TimeOfDayKey,
} from "../types";
import { getDisplayDate } from "../utils/locationAndTime";
import { getEffectiveTimeOfDay, getTimeOfDayMeta } from "../utils/momentMenus";

export type RewriteMode = "shorter" | "poetic" | "witty" | "story" | "bilingual";

export interface AnalyzeImageResult {
  captions: string[];
  hashtags: string[];
  detectedContext: DetectedContext;
  detectedTimeOfDay: TimeOfDayKey;
  suggestedLocation?: string;
  photoStory?: string;
  soundtrackMood?: string;
  visualNote?: string;
}

export interface AiRewriteResult {
  rewritten: string;
  extraHashtags: string[];
}

export interface AiInsightResult {
  story: string;
  photographyNote: string;
  soundtrack: string;
  promptSuggestion: string;
}

export interface AiDigestResult {
  title: string;
  essay: string;
  aestheticSignature: string;
  nextPhotoIdeas: string[];
}

export interface AiChatTurn {
  role: "user" | "assistant";
  text: string;
}

async function postAiJson<T>(
  url: string,
  body: unknown,
  authToken?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      "Tính năng AI trực tiếp cần máy chủ Node.js (trên bản tĩnh GitHub Pages hiện không khả dụng)."
    );
  }

  const payload = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(payload.error || "Không thể kết nối dịch vụ Gemini AI.");
  }
  return payload;
}

export async function checkAiServerHealth(): Promise<{
  available: boolean;
  hasApiKey: boolean;
}> {
  try {
    const resp = await fetch("/api/ai/status");
    const ct = resp.headers.get("content-type") || "";
    if (!resp.ok || !ct.includes("application/json")) {
      return { available: false, hasApiKey: false };
    }
    return (await resp.json()) as { available: boolean; hasApiKey: boolean };
  } catch {
    return { available: false, hasApiKey: false };
  }
}

export function requestAnalyzeImages(
  params: {
    imagesBase64?: string[];
    imageUrls?: string[];
    style: CaptionStyle;
    context: ContextCategory;
    locationHint?: string;
    customNote?: string;
    variationSeed?: number;
  },
  authToken: string
): Promise<AnalyzeImageResult> {
  return postAiJson<AnalyzeImageResult>(
    "/api/analyze-image",
    {
      imagesBase64: params.imagesBase64,
      imageUrls: params.imageUrls,
      mimeType: "image/jpeg",
      style: params.style,
      context: params.context,
      locationHint: params.locationHint?.trim() || undefined,
      customNote: params.customNote?.trim() || undefined,
      variationSeed: params.variationSeed,
    },
    authToken
  );
}

export function requestAiRewrite(
  params: {
    caption: string;
    mode: RewriteMode;
    context?: string;
    locationLabel?: string;
  },
  authToken: string
): Promise<AiRewriteResult> {
  return postAiJson<AiRewriteResult>("/api/ai/rewrite", params, authToken);
}

export function requestAiInsight(post: MomentPost): Promise<AiInsightResult> {
  const timeMeta = getTimeOfDayMeta(getEffectiveTimeOfDay(post));
  return postAiJson<AiInsightResult>("/api/ai/insight", {
    caption: post.caption,
    context: post.context,
    style: post.style,
    locationLabel: post.locationLabel,
    tone: post.visualAnalysis.tone,
    brightnessLabel: post.visualAnalysis.brightnessLabel,
    timeLabel: timeMeta.title,
  });
}

export async function requestAiSpeech(params: {
  text: string;
  voice?: "Kore" | "Zephyr" | "Charon" | "Puck" | "Fenrir";
  styleHint?: string;
}): Promise<string> {
  const data = await postAiJson<{ audioBase64: string; mimeType: string }>(
    "/api/ai/tts",
    params
  );
  return `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
}

function serializeMomentsForAi(posts: MomentPost[]) {
  return posts.slice(0, 25).map((p) => ({
    caption: p.caption,
    context: p.context,
    style: p.style,
    timeOfDay: getTimeOfDayMeta(getEffectiveTimeOfDay(p)).shortLabel,
    locationLabel: p.locationLabel || "",
    tone: p.visualAnalysis.tone,
    date: getDisplayDate(p).slice(0, 10),
  }));
}

export function requestAiDigest(posts: MomentPost[]): Promise<AiDigestResult> {
  return postAiJson<AiDigestResult>("/api/ai/digest", {
    moments: serializeMomentsForAi(posts),
  });
}

export function requestAiChat(params: {
  question: string;
  posts: MomentPost[];
  history: AiChatTurn[];
}): Promise<{ answer: string }> {
  return postAiJson<{ answer: string }>("/api/ai/chat", {
    question: params.question,
    moments: serializeMomentsForAi(params.posts),
    history: params.history,
  });
}

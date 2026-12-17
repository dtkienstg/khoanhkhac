import { MomentPost } from "../types";
import { SAMPLE_POSTS } from "../data/samplePosts";

const STORAGE_KEY = "lumina_moments_v1";

export function loadMoments(): MomentPost[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_POSTS));
      return SAMPLE_POSTS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return SAMPLE_POSTS;
  } catch {
    return SAMPLE_POSTS;
  }
}

export function saveMoments(posts: MomentPost[]): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        "Bộ nhớ trình duyệt (localStorage) sắp đầy. Vui lòng xóa bớt khoảnh khắc cũ trước khi lưu thêm.",
    };
  }
}

export function resetSampleMoments(): MomentPost[] {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_POSTS));
  } catch {
    // Ignore storage error on reset
  }
  return SAMPLE_POSTS;
}

export function formatVietnameseDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatShortDay(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

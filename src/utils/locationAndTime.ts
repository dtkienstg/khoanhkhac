import { GeoCoordinates, MomentPost, TimeOfDayKey } from "../types";

export function getDisplayDate(post: Pick<MomentPost, "capturedAt" | "createdAt">): string {
  return post.capturedAt && !Number.isNaN(new Date(post.capturedAt).getTime())
    ? post.capturedAt
    : post.createdAt;
}

export function inferTimeOfDayFromDate(isoOrDate: string | Date): TimeOfDayKey {
  const dt = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const hour = Number.isNaN(dt.getTime()) ? 9 : dt.getHours();
  if (hour >= 5 && hour < 11) return "ban-mai";
  if (hour >= 11 && hour < 15) return "giua-trua";
  if (hour >= 15 && hour < 19) return "hoang-hon";
  return "dem-tinh";
}

export function toLocalDateTimeInputValue(isoDate?: string): string {
  const dt = isoDate ? new Date(isoDate) : new Date();
  const safe = Number.isNaN(dt.getTime()) ? new Date() : dt;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${safe.getFullYear()}-${pad(safe.getMonth() + 1)}-${pad(safe.getDate())}T${pad(
    safe.getHours()
  )}:${pad(safe.getMinutes())}`;
}

export function fromLocalDateTimeInputValue(localVal: string): string {
  if (!localVal.trim()) return new Date().toISOString();
  const dt = new Date(localVal);
  return Number.isNaN(dt.getTime()) ? new Date().toISOString() : dt.toISOString();
}

export interface QuickTimePreset {
  id: string;
  label: string;
  getDate: () => Date;
  suggestedTimeOfDay: TimeOfDayKey;
}

export const QUICK_TIME_PRESETS: QuickTimePreset[] = [
  {
    id: "now",
    label: "Ngay lúc này",
    getDate: () => new Date(),
    suggestedTimeOfDay: inferTimeOfDayFromDate(new Date()),
  },
  {
    id: "morning",
    label: "Sáng nay · 08:00",
    getDate: () => {
      const d = new Date();
      d.setHours(8, 0, 0, 0);
      return d;
    },
    suggestedTimeOfDay: "ban-mai",
  },
  {
    id: "noon",
    label: "Trưa nay · 12:00",
    getDate: () => {
      const d = new Date();
      d.setHours(12, 0, 0, 0);
      return d;
    },
    suggestedTimeOfDay: "giua-trua",
  },
  {
    id: "sunset",
    label: "Chiều tà · 17:15",
    getDate: () => {
      const d = new Date();
      d.setHours(17, 15, 0, 0);
      return d;
    },
    suggestedTimeOfDay: "hoang-hon",
  },
  {
    id: "night",
    label: "Đêm tĩnh · 20:30",
    getDate: () => {
      const d = new Date();
      d.setHours(20, 30, 0, 0);
      return d;
    },
    suggestedTimeOfDay: "dem-tinh",
  },
  {
    id: "yesterday",
    label: "Hôm qua",
    getDate: () => {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return d;
    },
    suggestedTimeOfDay: inferTimeOfDayFromDate(new Date()),
  },
];

export function formatCoordinates(coords: GeoCoordinates): string {
  const latDir = coords.lat >= 0 ? "N" : "S";
  const lngDir = coords.lng >= 0 ? "E" : "W";
  return `${Math.abs(coords.lat).toFixed(4)}° ${latDir}, ${Math.abs(coords.lng).toFixed(4)}° ${lngDir}`;
}

export function formatDecimalCoordinates(coords: GeoCoordinates): string {
  return `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
}

export function parseCoordinateString(input: string): GeoCoordinates | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Support "10.0452, 105.7469" or "10.0452° N, 105.7469° E"
  const match =
    /^(-?\d+(?:\.\d+)?)\s*°?\s*([NSns])?\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*°?\s*([EWew])?$/.exec(
      trimmed
    );
  if (!match) return null;
  let lat = Number(match[1]);
  const latDir = (match[2] || "").toUpperCase();
  let lng = Number(match[3]);
  const lngDir = (match[4] || "").toUpperCase();

  if (latDir === "S") lat = -Math.abs(lat);
  if (lngDir === "W") lng = -Math.abs(lng);
  if (
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return {
    lat: Number(lat.toFixed(5)),
    lng: Number(lng.toFixed(5)),
  };
}

export async function reverseGeocodeCoordinates(
  lat: number,
  lng: number
): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=14&accept-language=vi`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    const data = (await res.json()) as {
      address?: {
        suburb?: string;
        quarter?: string;
        city_district?: string;
        district?: string;
        town?: string;
        city?: string;
        state?: string;
        county?: string;
      };
      name?: string;
    };
    const addr = data.address;
    if (!addr) return data.name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

    const area =
      addr.suburb ||
      addr.quarter ||
      addr.city_district ||
      addr.district ||
      addr.county ||
      addr.town;
    const city = addr.city || addr.state;
    const parts = [area, city].filter(
      (v, idx, arr): v is string => Boolean(v) && arr.indexOf(v) === idx
    );
    return parts.length > 0
      ? parts.join(", ").slice(0, 110)
      : `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

export function fetchDevicePosition(): Promise<GeoCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("Trình duyệt hoặc thiết bị không hỗ trợ định vị GPS."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              "Bạn đã từ chối quyền truy cập vị trí. Hãy cấp quyền hoặc tự nhập tọa độ."
            )
          );
        } else if (err.code === err.TIMEOUT) {
          reject(
            new Error(
              "Quá thời gian chờ tín hiệu GPS. Vui lòng thử lại hoặc nhập thủ công."
            )
          );
        } else {
          reject(
            new Error(
              "Không thể xác định tọa độ lúc này. Bạn có thể tự nhập địa điểm hoặc vĩ độ, kinh độ."
            )
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  });
}

export const POPULAR_LOCATION_PRESETS: string[] = [
  "Quận 1, Sài Gòn",
  "Quận 3, Sài Gòn",
  "Ninh Kiều, Cần Thơ",
  "Hoàn Kiếm, Hà Nội",
  "Đà Lạt, Lâm Đồng",
  "Bờ sông giờ vàng",
];

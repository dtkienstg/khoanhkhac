import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

// Dedicated v1beta client required for Gemini 3.8 TTS audio generation
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ADMIN_EMAIL = "kienm3525002@gstudent.ctu.edu.vn";
let firebaseWebApiKey = "";
try {
  const fbCfgPath = path.resolve(__dirname, "firebase-applet-config.json");
  if (fs.existsSync(fbCfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(fbCfgPath, "utf8")) as {
      apiKey?: string;
    };
    firebaseWebApiKey = parsedCfg.apiKey || "";
  }
} catch {
  firebaseWebApiKey = "";
}

const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

interface ClaimedAdminRecord {
  username: string;
  salt: string;
  hashHex: string;
}

let claimedAdmin: ClaimedAdminRecord | null = null;

function getConfiguredAdminCredentials(): {
  username: string;
  envPassword: string | null;
} {
  const username = (process.env.ADMIN_USERNAME || "admin").trim() || "admin";
  const rawPass = (process.env.ADMIN_PASSWORD || "").trim();
  return {
    username,
    envPassword: rawPass.length > 0 ? rawPass : null,
  };
}

function constantTimeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: "admin",
      exp: Date.now() + TOKEN_TTL_MS,
    }),
    "utf8"
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${sig}`;
}

function verifyAdminToken(authHeader: string | undefined): {
  valid: boolean;
  username?: string;
} {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return { valid: false };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { valid: false };
  }
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(payloadB64)
    .digest("base64url");

  if (!constantTimeStringEqual(sigB64, expectedSig)) {
    return { valid: false };
  }

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf8")
    ) as { sub?: string; role?: string; exp?: number };

    if (
      decoded.role !== "admin" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.exp !== "number" ||
      decoded.exp < Date.now()
    ) {
      return { valid: false };
    }
    return { valid: true, username: decoded.sub };
  } catch {
    return { valid: false };
  }
}

async function verifyFirebaseAdminIdToken(
  authHeader: string | undefined
): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith("Bearer ") || !firebaseWebApiKey) {
    return false;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.split(".").length !== 3) {
    return false;
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        firebaseWebApiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return false;
    const data = (await resp.json()) as {
      users?: { email?: string; emailVerified?: boolean }[];
    };
    const user = data.users?.[0];
    return Boolean(user && user.emailVerified === true && user.email === ADMIN_EMAIL);
  } catch {
    return false;
  }
}

interface AnalyzeImageRequestBody {
  imageBase64?: string;
  imagesBase64?: string[];
  imageUrls?: string[];
  mimeType?: string;
  style?: string;
  context?: string;
  locationHint?: string;
  customNote?: string;
  variationSeed?: number;
}

const VALID_STYLES = new Set(["Thơ mộng", "Hài hước", "Tối giản", "Tích cực"]);
const VALID_CONTEXTS = new Set([
  "Tự động",
  "Cà phê",
  "Hoàng hôn",
  "Ẩm thực",
  "Công việc",
  "Dạo phố",
  "Đời thường",
]);
const VALID_TIME_OF_DAY = new Set([
  "ban-mai",
  "giua-trua",
  "hoang-hon",
  "dem-tinh",
]);
const VALID_TTS_VOICES = new Set(["Kore", "Zephyr", "Charon", "Puck", "Fenrir"]);

function extractBase64Payload(raw: string): { mimeType: string; data: string } {
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/s.exec(raw.trim());
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1],
      data: dataUrlMatch[2],
    };
  }
  return {
    mimeType: "image/jpeg",
    data: raw.trim(),
  };
}

function extractJsonObject(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return candidate.slice(firstBrace, lastBrace + 1);
  }
  return candidate;
}

function formatGeminiError(
  error: unknown,
  fallbackMessage: string
): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  const lower = raw.toLowerCase();

  if (
    lower.includes("free tier is not available") ||
    lower.includes("permission_denied") ||
    lower.includes("403")
  ) {
    return {
      status: 403,
      message:
        "Khóa Gemini API của dự án hiện chưa bật gói Free/Billing (lỗi 403). Vui lòng kiểm tra hoặc chọn API Key trong Cài đặt > Secrets (Settings > Secrets).",
    };
  }

  if (lower.includes("api_key_invalid") || lower.includes("invalid api key")) {
    return {
      status: 400,
      message:
        "GEMINI_API_KEY chưa hợp lệ. Vui lòng kiểm tra lại khóa trong Cài đặt > Secrets.",
    };
  }

  if (lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return {
      status: 429,
      message:
        "Gemini API tạm hết hạn mức lượt gọi (429). Vui lòng đợi ít phút hoặc nâng cấp gói API Key trong Cài đặt > Secrets.",
    };
  }

  if (lower.includes("404") || lower.includes("not_found")) {
    return {
      status: 404,
      message: "Mô hình AI không khả dụng trên phiên bản API hiện tại.",
    };
  }

  return {
    status: 500,
    message: raw ? `${fallbackMessage}: ${raw}` : fallbackMessage,
  };
}

const ALLOWED_IMAGE_FETCH_HOSTS = new Set([
  "firebasestorage.googleapis.com",
  "storage.googleapis.com",
  "images.unsplash.com",
]);

async function fetchAllowedImageAsBase64(
  imageUrl: string
): Promise<{ mimeType: string; data: string } | null> {
  try {
    const parsed = new URL(imageUrl);
    if (parsed.protocol !== "https:" || !ALLOWED_IMAGE_FETCH_HOSTS.has(parsed.hostname)) {
      return null;
    }
    const resp = await fetch(parsed.toString());
    if (!resp.ok) return null;
    const contentType = resp.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) return null;
    const arrayBuf = await resp.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > 5 * 1024 * 1024) {
      return null;
    }
    return {
      mimeType: contentType.split(";")[0].trim(),
      data: Buffer.from(arrayBuf).toString("base64"),
    };
  } catch {
    return null;
  }
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "24mb" }));

  // Check admin configuration & current Bearer token session
  app.get("/api/auth/status", (req, res) => {
    const { username, envPassword } = getConfiguredAdminCredentials();
    const hasPassword = Boolean(envPassword || claimedAdmin);
    const verified = verifyAdminToken(req.headers.authorization);

    res.json({
      configured: hasPassword,
      requiresSetup: !hasPassword,
      expectedUsername: claimedAdmin?.username || username,
      authenticated: verified.valid,
      username: verified.valid ? verified.username : null,
    });
  });

  // One-time first-run Admin password claim when ADMIN_PASSWORD env var is not yet set
  app.post("/api/auth/setup", (req, res) => {
    const { username: envUsername, envPassword } = getConfiguredAdminCredentials();
    if (envPassword || claimedAdmin) {
      res.status(409).json({
        error: "Tài khoản quản trị đã được thiết lập trước đó.",
      });
      return;
    }

    const body = (req.body ?? {}) as { username?: unknown; password?: unknown };
    const requestedUser =
      typeof body.username === "string" && body.username.trim().length > 0
        ? body.username.trim()
        : envUsername;
    const password = typeof body.password === "string" ? body.password : "";

    if (requestedUser !== envUsername) {
      res.status(400).json({
        error: `Tên đăng nhập quản trị phải là "${envUsername}".`,
      });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: "Mật khẩu phải có độ dài từ 6 đến 128 ký tự.",
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    claimedAdmin = {
      username: requestedUser,
      salt,
      hashHex: derived,
    };

    const token = signAdminToken(requestedUser);
    res.json({ token, username: requestedUser });
  });

  // Verify Admin username & password on server
  app.post("/api/auth/login", (req, res) => {
    const { username: envUsername, envPassword } = getConfiguredAdminCredentials();
    const body = (req.body ?? {}) as { username?: unknown; password?: unknown };

    if (typeof body.username !== "string" || typeof body.password !== "string") {
      res.status(400).json({ error: "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu." });
      return;
    }

    const inputUsername = body.username.trim();
    const inputPassword = body.password;

    if (envPassword) {
      if (
        !constantTimeStringEqual(inputUsername, envUsername) ||
        !constantTimeStringEqual(inputPassword, envPassword)
      ) {
        res.status(401).json({ error: "Tên đăng nhập hoặc mật khẩu không chính xác." });
        return;
      }
      const token = signAdminToken(envUsername);
      res.json({ token, username: envUsername });
      return;
    }

    if (!claimedAdmin) {
      res.status(400).json({
        error: "Chưa thiết lập mật khẩu Admin lần đầu.",
        requiresSetup: true,
      });
      return;
    }

    const derived = crypto
      .scryptSync(inputPassword, claimedAdmin.salt, 64)
      .toString("hex");

    if (
      !constantTimeStringEqual(inputUsername, claimedAdmin.username) ||
      !constantTimeStringEqual(derived, claimedAdmin.hashHex)
    ) {
      res.status(401).json({ error: "Tên đăng nhập hoặc mật khẩu không chính xác." });
      return;
    }

    const token = signAdminToken(claimedAdmin.username);
    res.json({ token, username: claimedAdmin.username });
  });

  app.get("/api/ai/status", (_req, res) => {
    res.json({
      available: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Protected Gemini Vision route — only verified Admin can analyze & draft posts
  app.post("/api/analyze-image", async (req, res) => {
    try {
      const authCheck = verifyAdminToken(req.headers.authorization);
      const firebaseValid = authCheck.valid
        ? true
        : await verifyFirebaseAdminIdToken(req.headers.authorization);
      if (!firebaseValid) {
        res.status(401).json({
          error: "Vui lòng đăng nhập tài khoản Admin để sử dụng phân tích Gemini Vision.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra phần Cài đặt > Secrets.",
        });
        return;
      }

      const body = (req.body ?? {}) as AnalyzeImageRequestBody;
      const rawInputs: string[] = [];
      if (Array.isArray(body.imagesBase64)) {
        for (const entry of body.imagesBase64) {
          if (typeof entry === "string" && entry.trim().length > 0) {
            rawInputs.push(entry);
          }
        }
      } else if (typeof body.imageBase64 === "string" && body.imageBase64.trim().length > 0) {
        rawInputs.push(body.imageBase64);
      }

      const imageParts: { mimeType: string; data: string }[] = rawInputs
        .slice(0, 6)
        .map((raw) => {
          const extracted = extractBase64Payload(raw);
          return {
            mimeType: body.mimeType || extracted.mimeType || "image/jpeg",
            data: extracted.data,
          };
        })
        .filter((part) => part.data && part.data.length >= 32);

      if (imageParts.length === 0 && Array.isArray(body.imageUrls)) {
        for (const rawUrl of body.imageUrls.slice(0, 4)) {
          if (typeof rawUrl === "string" && rawUrl.startsWith("https://")) {
            const fetched = await fetchAllowedImageAsBase64(rawUrl);
            if (fetched) {
              imageParts.push(fetched);
            }
          }
        }
      }

      if (imageParts.length === 0) {
        res.status(400).json({
          error: "Thiếu dữ liệu ảnh hợp lệ để phân tích. Vui lòng chọn ảnh hoặc thử lại.",
        });
        return;
      }

      const style = VALID_STYLES.has(body.style ?? "") ? body.style! : "Thơ mộng";
      const context = VALID_CONTEXTS.has(body.context ?? "") ? body.context! : "Tự động";
      const variationHint =
        typeof body.variationSeed === "number" && body.variationSeed > 0
          ? `Lần gợi ý thứ ${body.variationSeed + 1}: hãy viết góc nhìn mới mẻ, tránh lặp lại câu chữ cũ.`
          : "";

      const styleGuidance: Record<string, string> = {
        "Thơ mộng":
          "Ngôn từ giàu chất thơ, tinh tế, gợi cảm giác tĩnh lặng, ánh sáng và chiều sâu cảm xúc.",
        "Hài hước":
          "Duyên dáng, hóm hỉnh tự nhiên kiểu đời thường Việt Nam, nhẹ nhàng và dễ mến, không sáo rỗng.",
        "Tối giản":
          "Cô đọng, súc tích (1 câu ngắn gọn dưới 15 từ), tinh khiết như một dòng ghi chú nhật ký kiến trúc.",
        "Tích cực":
          "Ấm áp, tràn đầy năng lượng dịu dàng, truyền cảm hứng trân trọng hiện tại.",
      };

      const contextPrompt =
        context === "Tự động"
          ? "Tự động nhận diện ngữ cảnh chính của bộ ảnh trong 6 nhóm: Cà phê, Hoàng hôn, Ẩm thực, Công việc, Dạo phố, Đời thường."
          : `Ngữ cảnh người dùng chọn là "${context}". Hãy kết hợp chi tiết thực tế trong ảnh với không khí của ngữ cảnh này.`;

      const locationPrompt =
        typeof body.locationHint === "string" && body.locationHint.trim()
          ? `Địa điểm người dùng gắn là: "${body.locationHint.trim().slice(0, 120)}". Hãy khéo léo lồng ghép không khí nơi này nếu phù hợp.`
          : "";

      const customNotePrompt =
        typeof body.customNote === "string" && body.customNote.trim()
          ? `Ghi chú bối cảnh từ tác giả: "${body.customNote.trim().slice(0, 180)}". Hãy tôn trọng ý này khi viết caption.`
          : "";

      const multiImageInstruction =
        imageParts.length > 1
          ? `Hãy quan sát tổng thể cả chuỗi ${imageParts.length} bức ảnh này (sự liên kết câu chuyện, ánh sáng, màu sắc, không gian và các chi tiết qua từng khung hình).`
          : "Hãy quan sát kỹ bức ảnh này (màu sắc, ánh sáng, vật thể, không gian, bối cảnh).";

      const prompt = [
        multiImageInstruction,
        `Phong cách viết: "${style}" — ${styleGuidance[style]}`,
        contextPrompt,
        locationPrompt,
        customNotePrompt,
        variationHint,
        "Yêu cầu trả về JSON chính xác với:",
        "- captions: mảng đúng 3 câu caption tiếng Việt tự nhiên, chân thật, xâu chuỗi cảm xúc của bức ảnh / bộ ảnh.",
        "- hashtags: mảng 4 đến 5 hashtag tiếng Việt viết liền (bắt đầu bằng #, chữ thường, tinh tế, phù hợp ảnh).",
        '- detectedContext: chọn đúng 1 giá trị trong ["Cà phê", "Hoàng hôn", "Ẩm thực", "Công việc", "Dạo phố", "Đời thường"].',
        '- detectedTimeOfDay: dựa vào ánh sáng, bầu trời, đèn phố hoặc đồng hồ trong ảnh để chọn đúng 1 trong 4 giá trị: "ban-mai" (nắng sớm/sáng), "giua-trua" (nắng đứng/trưa), "hoang-hon" (chiều tà/giờ vàng), "dem-tinh" (tối/đêm/đèn vàng).',
        "- suggestedLocation: 1 cụm từ ngắn (tối đa 6 từ tiếng Việt) gợi ý không gian hoặc bối cảnh chốn dừng chân trong ảnh (ví dụ: 'Quán cà phê góc phố', 'Bến sông giờ vàng', 'Góc bàn bên cửa sổ').",
        "- photoStory: 2 câu tản văn ngắn (tối đa 55 từ) bằng tiếng Việt kể lại không khí và câu chuyện ẩn sau khoảnh khắc.",
        "- soundtrackMood: gợi ý 1 thể loại nhạc hoặc âm thanh nền hợp tâm trạng ảnh (tối đa 12 từ, ví dụ: 'Acoustic guitar mộc · Tiếng mưa nhẹ bên hiên').",
        "- visualNote: 1 câu nhận xét ngắn (tối đa 22 từ) bằng tiếng Việt về ánh sáng, bố cục và cảm giác màu sắc tổng thể.",
      ]
        .filter(Boolean)
        .join("\n");

      const schema = {
        type: "object",
        properties: {
          captions: {
            type: "array",
            items: { type: "string" },
            description: "3 gợi ý caption tiếng Việt tự nhiên dựa trên ảnh.",
          },
          hashtags: {
            type: "array",
            items: { type: "string" },
            description: "4-5 hashtag phù hợp bắt đầu bằng #.",
          },
          detectedContext: {
            type: "string",
            description:
              "Ngữ cảnh nhận diện: Cà phê, Hoàng hôn, Ẩm thực, Công việc, Dạo phố, hoặc Đời thường.",
          },
          detectedTimeOfDay: {
            type: "string",
            description: "ban-mai, giua-trua, hoang-hon, hoặc dem-tinh.",
          },
          suggestedLocation: {
            type: "string",
            description: "Gợi ý ngắn không gian/địa điểm trong ảnh.",
          },
          photoStory: {
            type: "string",
            description: "2 câu tản văn ngắn mở rộng câu chuyện.",
          },
          soundtrackMood: {
            type: "string",
            description: "Gợi ý âm nhạc / âm thanh nền đồng điệu.",
          },
          visualNote: {
            type: "string",
            description: "Nhận xét ngắn về ánh sáng và tông màu tổng thể.",
          },
        },
        required: [
          "captions",
          "hashtags",
          "detectedContext",
          "detectedTimeOfDay",
          "suggestedLocation",
          "photoStory",
          "soundtrackMood",
          "visualNote",
        ],
      };

      const callModel = async (modelName: string, useThinkingLevel: boolean) => {
        return ai.interactions.create({
          model: modelName,
          system_instruction:
            "Bạn là biên tập viên nghệ thuật và nhiếp ảnh người Việt cho ứng dụng nhật ký khoảnh khắc Lumina. Luôn phản hồi bằng tiếng Việt tự nhiên, chuẩn mực, tinh tế, tránh sáo rỗng và không dùng từ ngữ quảng cáo.",
          input: [
            ...imageParts.map((part) => ({
              type: "image" as const,
              mime_type: part.mimeType,
              data: part.data,
            })),
            {
              type: "text",
              text: prompt,
            },
          ],
          ...(useThinkingLevel
            ? { generation_config: { thinking_level: "low" as const } }
            : {}),
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
          store: false,
        });
      };

      let interaction;
      try {
        interaction = await callModel("gemini-4-hydrogen", true);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("404") || message.includes("NOT_FOUND")) {
          interaction = await callModel("gemini-3.5-flash-lite", false);
        } else {
          throw err;
        }
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "Gemini không trả về nội dung phân tích. Vui lòng thử lại.",
        });
        return;
      }

      const parsed = JSON.parse(extractJsonObject(rawText)) as {
        captions?: string[];
        hashtags?: string[];
        detectedContext?: string;
        detectedTimeOfDay?: string;
        suggestedLocation?: string;
        photoStory?: string;
        soundtrackMood?: string;
        visualNote?: string;
      };

      const captions = Array.isArray(parsed.captions)
        ? parsed.captions
            .map((c) => String(c).trim())
            .filter(Boolean)
            .slice(0, 3)
        : [];

      const hashtags = Array.isArray(parsed.hashtags)
        ? parsed.hashtags
            .map((tag) => {
              const cleaned = String(tag).trim().replace(/\s+/g, "");
              return cleaned.startsWith("#") ? cleaned : `#${cleaned}`;
            })
            .filter((tag) => tag.length > 1)
            .slice(0, 6)
        : [];

      const detectedContext = VALID_CONTEXTS.has(parsed.detectedContext ?? "")
        ? parsed.detectedContext!
        : context === "Tự động"
          ? "Đời thường"
          : context;

      const detectedTimeOfDay = VALID_TIME_OF_DAY.has(parsed.detectedTimeOfDay ?? "")
        ? parsed.detectedTimeOfDay!
        : "ban-mai";

      res.json({
        captions,
        hashtags,
        detectedContext,
        detectedTimeOfDay,
        suggestedLocation: String(parsed.suggestedLocation ?? "").trim().slice(0, 100),
        photoStory: String(parsed.photoStory ?? "").trim().slice(0, 400),
        soundtrackMood: String(parsed.soundtrackMood ?? "").trim().slice(0, 140),
        visualNote: String(parsed.visualNote ?? "").trim(),
      });
    } catch (error: unknown) {
      console.error("Gemini analyze-image error:", error);
      const formatted = formatGeminiError(
        error,
        "Không thể phân tích ảnh qua Gemini Vision"
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Protected AI Caption Rewriter for Admin Editor & Upload Studio
  app.post("/api/ai/rewrite", async (req, res) => {
    try {
      const authCheck = verifyAdminToken(req.headers.authorization);
      const firebaseValid = authCheck.valid
        ? true
        : await verifyFirebaseAdminIdToken(req.headers.authorization);
      if (!firebaseValid) {
        res.status(401).json({
          error: "Vui lòng đăng nhập tài khoản Admin để sử dụng Biên tập viên AI.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ.",
        });
        return;
      }

      const body = (req.body ?? {}) as {
        caption?: string;
        mode?: string;
        context?: string;
        locationLabel?: string;
      };
      const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 800) : "";
      if (!caption) {
        res.status(400).json({ error: "Vui lòng nhập lời bình trước khi biến tấu." });
        return;
      }

      const modeInstructions: Record<string, string> = {
        shorter:
          "Rút gọn lời bình thành 1 câu tối giản cực kỳ súc tích (tối đa 14 từ), giữ nguyên hồn cốt.",
        poetic:
          "Viết lại lời bình giàu chất thơ, tinh tế về ánh sáng, bóng đổ và sự tĩnh tại trong khoảnh khắc.",
        witty:
          "Viết lại với nét hóm hỉnh, duyên dáng kiểu đời thường Việt Nam nhưng vẫn tinh tế.",
        story:
          "Mở rộng thành 2 đến 3 câu tản văn nhật ký sâu sắc (tối đa 65 từ), có nhịp điệu nhẹ nhàng.",
        bilingual:
          "Giữ hoặc trau chuốt câu tiếng Việt lên trên, xuống dòng thêm bản dịch tiếng Anh súc tích, tinh tế phía dưới (chỉ 1 dòng tiếng Việt + 1 dòng tiếng Anh).",
      };

      const mode = typeof body.mode === "string" && modeInstructions[body.mode] ? body.mode : "poetic";
      const prompt = [
        `Lời bình gốc: "${caption}"`,
        body.context ? `Ngữ cảnh: ${String(body.context).slice(0, 40)}` : "",
        body.locationLabel ? `Địa điểm: ${String(body.locationLabel).slice(0, 100)}` : "",
        `Yêu cầu biên tập: ${modeInstructions[mode]}`,
        "Trả về JSON gồm rewritten (nội dung đã viết lại) và extraHashtags (2 hashtag gợi ý thêm).",
      ]
        .filter(Boolean)
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Bạn là biên tập viên văn học cho tạp chí ảnh tối giản Lumina. Luôn giữ giọng văn tinh tế, chân thật.",
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              rewritten: { type: "string" },
              extraHashtags: { type: "array", items: { type: "string" } },
            },
            required: ["rewritten", "extraHashtags"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(
        extractJsonObject(interaction.output_text?.trim() || "{}")
      ) as {
        rewritten?: string;
        extraHashtags?: string[];
      };

      const rewritten = String(parsed.rewritten || "").trim();
      if (!rewritten) {
        res.status(502).json({ error: "AI chưa trả về bản biên tập mới." });
        return;
      }

      const extraHashtags = Array.isArray(parsed.extraHashtags)
        ? parsed.extraHashtags
            .map((t) => {
              const clean = String(t).trim().replace(/\s+/g, "");
              return clean.startsWith("#") ? clean : `#${clean}`;
            })
            .filter((t) => t.length > 1)
            .slice(0, 3)
        : [];

      res.json({ rewritten: rewritten.slice(0, 950), extraHashtags });
    } catch (error: unknown) {
      console.error("Gemini rewrite error:", error);
      const formatted = formatGeminiError(
        error,
        "Không thể viết lại lời bình qua AI"
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Public & Admin AI Deep Insight for any moment card
  app.post("/api/ai/insight", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ." });
        return;
      }

      const body = (req.body ?? {}) as {
        caption?: string;
        context?: string;
        style?: string;
        locationLabel?: string;
        tone?: string;
        brightnessLabel?: string;
        timeLabel?: string;
      };
      const caption = typeof body.caption === "string" ? body.caption.trim().slice(0, 800) : "";
      if (!caption) {
        res.status(400).json({ error: "Thiếu nội dung khoảnh khắc để phân tích." });
        return;
      }

      const prompt = [
        `Khoảnh khắc Lumina:`,
        `- Lời bình: "${caption}"`,
        body.context ? `- Chủ đề: ${String(body.context).slice(0, 40)}` : "",
        body.timeLabel ? `- Thời khắc: ${String(body.timeLabel).slice(0, 40)}` : "",
        body.style ? `- Phong cách: ${String(body.style).slice(0, 40)}` : "",
        body.locationLabel ? `- Địa điểm: ${String(body.locationLabel).slice(0, 120)}` : "",
        body.tone ? `- Sắc thái ánh sáng: ${String(body.tone).slice(0, 40)} (${String(body.brightnessLabel || "").slice(0, 40)})` : "",
        "Hãy viết JSON bằng tiếng Việt tinh tế gồm:",
        "- story: 1 đoạn tản văn nhỏ 2 câu (tối đa 50 từ) mở rộng cảm xúc của khoảnh khắc này.",
        "- photographyNote: 1 lời bình ngắn về góc nhìn nhiếp ảnh & nhịp điệu ánh sáng.",
        "- soundtrack: 1 gợi ý bản nhạc hoặc âm thanh nền phù hợp để vừa ngắm ảnh vừa nghe.",
        "- promptSuggestion: 1 gợi ý ý tưởng chụp khung hình tiếp nối bộ ảnh này.",
      ]
        .filter(Boolean)
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Bạn là giám tuyển triển lãm nhiếp ảnh tối giản Lumina. Phản hồi 100% tiếng Việt trang nhã.",
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              story: { type: "string" },
              photographyNote: { type: "string" },
              soundtrack: { type: "string" },
              promptSuggestion: { type: "string" },
            },
            required: ["story", "photographyNote", "soundtrack", "promptSuggestion"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(
        extractJsonObject(interaction.output_text?.trim() || "{}")
      ) as {
        story?: string;
        photographyNote?: string;
        soundtrack?: string;
        promptSuggestion?: string;
      };

      res.json({
        story: String(parsed.story || "").trim(),
        photographyNote: String(parsed.photographyNote || "").trim(),
        soundtrack: String(parsed.soundtrack || "").trim(),
        promptSuggestion: String(parsed.promptSuggestion || "").trim(),
      });
    } catch (error: unknown) {
      console.error("Gemini insight error:", error);
      const formatted = formatGeminiError(error, "Không thể tạo góc nhìn AI");
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Gemini TTS Audio Narration (gemini-3.8-flash-lite-tts on v1beta)
  app.post("/api/ai/tts", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ." });
        return;
      }

      const body = (req.body ?? {}) as {
        text?: string;
        voice?: string;
        styleHint?: string;
      };
      const text = typeof body.text === "string" ? body.text.trim().slice(0, 900) : "";
      if (!text) {
        res.status(400).json({ error: "Thiếu nội dung văn bản để đọc thành tiếng." });
        return;
      }

      const voice = VALID_TTS_VOICES.has(body.voice ?? "") ? body.voice! : "Kore";
      const speechStyle =
        typeof body.styleHint === "string" && body.styleHint.trim()
          ? body.styleHint.trim().slice(0, 120)
          : "Gentle, poetic, unhurried Vietnamese literary journal narrator";

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-lite-tts",
        input: [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style: speechStyle,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              voice,
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({
          error: "Gemini TTS không trả về dữ liệu âm thanh.",
        });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
      });
    } catch (error: unknown) {
      console.error("Gemini TTS error:", error);
      const formatted = formatGeminiError(error, "Không thể tạo giọng đọc AI");
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Journal Digest — summarizes all moments into an editorial reflection essay
  app.post("/api/ai/digest", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ." });
        return;
      }

      const body = (req.body ?? {}) as { moments?: unknown[] };
      const rawList = Array.isArray(body.moments) ? body.moments.slice(0, 25) : [];
      if (rawList.length === 0) {
        res.status(400).json({ error: "Cần ít nhất 1 khoảnh khắc để tổng kết." });
        return;
      }

      const serialized = rawList
        .map((m, idx) => {
          const item = m as Record<string, unknown>;
          return `${idx + 1}. [${String(item.context || "")} · ${String(
            item.timeOfDay || ""
          )} · ${String(item.style || "")}] ${String(
            item.locationLabel || "Không rõ nơi chốn"
          )} — "${String(item.caption || "").slice(0, 220)}" (Tông: ${String(
            item.tone || ""
          )})`;
        })
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Bạn là tổng biên tập của Lumina. Hãy đọc các trang nhật ký ảnh và viết bài tổng kết tinh tế, sâu lắng bằng tiếng Việt.",
        input: [
          "Dưới đây là danh sách các khoảnh khắc gần đây:",
          serialized,
          "Trả về JSON với:",
          "- title: Tiêu đề tản văn tổng kết (5-9 từ, giàu chất thơ).",
          "- essay: Đoạn tản văn 3-4 câu xâu chuỗi nhịp sống, ánh sáng và tâm trạng chung của tác giả.",
          "- aestheticSignature: 1 cụm từ đúc kết dấu ấn thẩm mỹ (tối đa 12 từ).",
          "- nextPhotoIdeas: Mảng đúng 2 gợi ý chủ đề chụp ảnh tiếp theo phù hợp gu của tác giả.",
        ].join("\n"),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string" },
              essay: { type: "string" },
              aestheticSignature: { type: "string" },
              nextPhotoIdeas: { type: "array", items: { type: "string" } },
            },
            required: ["title", "essay", "aestheticSignature", "nextPhotoIdeas"],
          },
        },
        store: false,
      });

      const parsed = JSON.parse(
        extractJsonObject(interaction.output_text?.trim() || "{}")
      ) as {
        title?: string;
        essay?: string;
        aestheticSignature?: string;
        nextPhotoIdeas?: string[];
      };

      res.json({
        title: String(parsed.title || "Nhịp điệu ánh sáng qua từng khung hình").trim(),
        essay: String(parsed.essay || "").trim(),
        aestheticSignature: String(parsed.aestheticSignature || "").trim(),
        nextPhotoIdeas: Array.isArray(parsed.nextPhotoIdeas)
          ? parsed.nextPhotoIdeas.map((s) => String(s).trim()).filter(Boolean).slice(0, 3)
          : [],
      });
    } catch (error: unknown) {
      console.error("Gemini digest error:", error);
      const formatted = formatGeminiError(error, "Không thể tạo tổng kết AI");
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // AI Journal Q&A Companion (multi-turn stateless grounded in user's moments)
  app.post("/api/ai/chat", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({ error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ." });
        return;
      }

      const body = (req.body ?? {}) as {
        question?: string;
        moments?: unknown[];
        history?: { role?: string; text?: string }[];
      };

      const question =
        typeof body.question === "string" ? body.question.trim().slice(0, 600) : "";
      if (!question) {
        res.status(400).json({ error: "Vui lòng nhập câu hỏi." });
        return;
      }

      const rawMoments = Array.isArray(body.moments) ? body.moments.slice(0, 25) : [];
      const momentsContext = rawMoments
        .map((m, idx) => {
          const item = m as Record<string, unknown>;
          return `- Bài #${idx + 1}: "${String(item.caption || "").slice(0, 200)}" | Chủ đề: ${String(
            item.context || ""
          )} | Thời khắc: ${String(item.timeOfDay || "")} | Địa điểm: ${String(
            item.locationLabel || "Chưa gắn"
          )} | Phong cách: ${String(item.style || "")} | Màu/Tông: ${String(
            item.tone || ""
          )} | Ngày: ${String(item.date || "")}`;
        })
        .join("\n");

      const recentHistory = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map(
              (h) =>
                `${h.role === "assistant" ? "Lumina AI" : "Người dùng"}: ${String(
                  h.text || ""
                ).slice(0, 400)}`
            )
            .join("\n")
        : "";

      const prompt = [
        "Dữ liệu nhật ký khoảnh khắc hiện có:",
        momentsContext || "(Hiện chưa có bài đăng nào)",
        recentHistory ? `\nLịch sử hội thoại gần đây:\n${recentHistory}` : "",
        `\nCâu hỏi mới: ${question}`,
      ]
        .filter(Boolean)
        .join("\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Bạn là Trợ lý Biên tập Lumina — người bạn đồng hành tinh tế hiểu rõ bộ sưu tập ảnh của người dùng. Trả lời bằng tiếng Việt ngắn gọn, rõ ràng, ấm áp và bám sát dữ liệu các khoảnh khắc được cung cấp.",
        input: prompt,
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: "AI chưa trả về câu trả lời." });
        return;
      }

      res.json({ answer });
    } catch (error: unknown) {
      console.error("Gemini chat error:", error);
      const formatted = formatGeminiError(
        error,
        "Không thể kết nối Trợ lý Lumina AI"
      );
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      const indexHtml = path.join(distPath, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Not Found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Lumina server listening on http://localhost:${PORT}`);
  });
}

createServer();

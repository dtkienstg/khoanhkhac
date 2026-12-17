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
  mimeType?: string;
  style?: string;
  context?: string;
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

      if (rawInputs.length === 0) {
        res.status(400).json({ error: "Thiếu dữ liệu ảnh để phân tích." });
        return;
      }

      const imageParts = rawInputs
        .slice(0, 6)
        .map((raw) => {
          const extracted = extractBase64Payload(raw);
          return {
            mimeType: body.mimeType || extracted.mimeType || "image/jpeg",
            data: extracted.data,
          };
        })
        .filter((part) => part.data && part.data.length >= 32);

      if (imageParts.length === 0) {
        res.status(400).json({ error: "Dữ liệu ảnh không hợp lệ." });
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

      const multiImageInstruction =
        imageParts.length > 1
          ? `Hãy quan sát tổng thể cả chuỗi ${imageParts.length} bức ảnh này (sự liên kết câu chuyện, ánh sáng, màu sắc, không gian và các chi tiết qua từng khung hình).`
          : "Hãy quan sát kỹ bức ảnh này (màu sắc, ánh sáng, vật thể, không gian, bối cảnh).";

      const prompt = [
        multiImageInstruction,
        `Phong cách viết: "${style}" — ${styleGuidance[style]}`,
        contextPrompt,
        variationHint,
        "Yêu cầu trả về JSON chính xác với:",
        "- captions: mảng đúng 3 câu caption tiếng Việt tự nhiên, chân thật, xâu chuỗi cảm xúc của bức ảnh / bộ ảnh.",
        "- hashtags: mảng 4 đến 5 hashtag tiếng Việt không dấu hoặc có dấu viết liền (bắt đầu bằng #, chữ thường, tinh tế, phù hợp ảnh).",
        '- detectedContext: chọn đúng 1 giá trị trong ["Cà phê", "Hoàng hôn", "Ẩm thực", "Công việc", "Dạo phố", "Đời thường"].',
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
          visualNote: {
            type: "string",
            description: "Nhận xét ngắn về ánh sáng và tông màu tổng thể.",
          },
        },
        required: ["captions", "hashtags", "detectedContext", "visualNote"],
      };

      const callModel = async (modelName: string) => {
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
        interaction = await callModel("gemini-2.5-flash");
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        if (message.includes("404") || message.includes("NOT_FOUND")) {
          interaction = await callModel("gemini-4-hydrogen");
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

      const parsed = JSON.parse(rawText) as {
        captions?: string[];
        hashtags?: string[];
        detectedContext?: string;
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

      res.json({
        captions,
        hashtags,
        detectedContext,
        visualNote: String(parsed.visualNote ?? "").trim(),
      });
    } catch (error: unknown) {
      console.error("Gemini analyze-image error:", error);
      const message = error instanceof Error ? error.message : "Lỗi kết nối Gemini API.";
      res.status(500).json({
        error: `Không thể phân tích ảnh qua Gemini Vision: ${message}`,
      });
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

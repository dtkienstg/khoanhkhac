import React, { useState } from "react";
import {
  Sparkles,
  Loader2,
  Send,
  Camera,
  BookOpen,
  MessageSquare,
  AlertCircle,
} from "lucide-react";
import { MomentPost } from "../types";
import {
  AiChatTurn,
  AiDigestResult,
  requestAiChat,
  requestAiDigest,
} from "../services/aiService";

interface AiJournalStudioProps {
  posts: MomentPost[];
}

const STARTER_PROMPTS = [
  "Tổng kết nhịp sống & ánh sáng gần đây?",
  "Đặt 1 tên triển lãm cho bộ ảnh này",
  "Gợi ý chủ đề chụp ảnh ngày mai",
  "Phong cách và sắc màu nào nổi bật nhất?",
];

export const AiJournalStudio: React.FC<AiJournalStudioProps> = ({ posts }) => {
  const [digest, setDigest] = useState<AiDigestResult | null>(null);
  const [isLoadingDigest, setIsLoadingDigest] = useState(false);
  const [digestError, setDigestError] = useState("");

  const [chatHistory, setChatHistory] = useState<AiChatTurn[]>([]);
  const [question, setQuestion] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [chatError, setChatError] = useState("");

  const handleGenerateDigest = async () => {
    if (posts.length === 0 || isLoadingDigest) return;
    setIsLoadingDigest(true);
    setDigestError("");
    try {
      const result = await requestAiDigest(posts);
      setDigest(result);
    } catch (err: unknown) {
      setDigestError(
        err instanceof Error ? err.message : "Không thể tạo tổng kết nhật ký AI."
      );
    } finally {
      setIsLoadingDigest(false);
    }
  };

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isAsking) return;

    const nextHistory: AiChatTurn[] = [
      ...chatHistory,
      { role: "user", text: trimmed },
    ];
    setChatHistory(nextHistory);
    setQuestion("");
    setChatError("");
    setIsAsking(true);

    try {
      const res = await requestAiChat({
        question: trimmed,
        posts,
        history: chatHistory,
      });
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: res.answer },
      ]);
    } catch (err: unknown) {
      setChatError(
        err instanceof Error ? err.message : "Không thể kết nối Trợ lý Lumina AI."
      );
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2DDD5] p-6 sm:p-8 space-y-6">
      <div className="border-b border-[#E2DDD5] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[10px] tracking-[0.18em] uppercase text-[#8A6B49] mb-1.5 inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Lumina AI Studio · Gemini 4</span>
          </p>
          <h3 className="font-serif text-[28px] sm:text-[32px] font-normal text-[#1C1B19] leading-tight">
            Tổng kết Tản văn &amp; Hỏi đáp Khoảnh khắc
          </h3>
        </div>

        <button
          type="button"
          onClick={handleGenerateDigest}
          disabled={posts.length === 0 || isLoadingDigest}
          className="min-h-[44px] px-5 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-45 text-white text-[11px] font-medium tracking-[0.16em] uppercase inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
        >
          {isLoadingDigest ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <BookOpen className="w-4 h-4" />
          )}
          <span>
            {digest ? "Viết lại tổng kết AI" : "Tạo tổng kết nhật ký AI"}
          </span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Editorial Digest */}
        <div className="lg:col-span-6 border border-[#E2DDD5] bg-[#FAF9F6] p-5 sm:p-6 space-y-4">
          <p className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275]">
            Tản văn tổng hợp bộ sưu tập ({posts.length} khoảnh khắc)
          </p>

          {digestError && (
            <div className="border border-[#8B2E2E]/40 bg-white p-3.5 flex items-start gap-2 text-[13px] text-[#8B2E2E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{digestError}</span>
            </div>
          )}

          {!digest && !isLoadingDigest && !digestError && (
            <div className="py-6 space-y-3">
              <p className="font-serif text-[22px] text-[#1C1B19] leading-snug">
                “Để Gemini đọc xuyên suốt màu sắc, ánh sáng và câu chữ trong nhật ký của bạn.”
              </p>
              <p className="text-[13px] text-[#8C8275] leading-relaxed">
                Nhấn nút phía trên để AI viết bài tản văn tổng kết hành trình lưu giữ khoảnh khắc và gợi ý 2 ý tưởng chụp ảnh mới mang đậm dấu ấn cá nhân.
              </p>
            </div>
          )}

          {isLoadingDigest && (
            <div className="py-8 flex items-center gap-3 text-[13px] text-[#8C8275]">
              <Loader2 className="w-5 h-5 animate-spin text-[#8A6B49]" />
              <span>Gemini đang chắt lọc mạch cảm xúc từ {posts.length} khoảnh khắc...</span>
            </div>
          )}

          {digest && !isLoadingDigest && (
            <div className="space-y-4">
              {digest.aestheticSignature && (
                <p className="text-[11px] tracking-[0.14em] uppercase text-[#8A6B49]">
                  Dấu ấn thẩm mỹ: {digest.aestheticSignature}
                </p>
              )}
              <h4 className="font-serif text-[26px] text-[#1C1B19] leading-snug font-normal">
                {digest.title}
              </h4>
              <p className="text-[14px] text-[#1C1B19]/90 leading-relaxed whitespace-pre-line">
                {digest.essay}
              </p>

              {digest.nextPhotoIdeas.length > 0 && (
                <div className="pt-3 border-t border-[#E2DDD5] space-y-2">
                  <p className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] inline-flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-[#8A6B49]" />
                    <span>Gợi ý khung hình tiếp theo</span>
                  </p>
                  <ul className="space-y-2">
                    {digest.nextPhotoIdeas.map((idea, idx) => (
                      <li
                        key={idx}
                        className="bg-white border border-[#E2DDD5] p-3 text-[13px] text-[#1C1B19]"
                      >
                        {idea}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: AI Journal Q&A Companion */}
        <div className="lg:col-span-6 border border-[#E2DDD5] bg-[#FAF9F6] p-5 sm:p-6 space-y-4 flex flex-col">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] tracking-[0.16em] uppercase text-[#8C8275] inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#8A6B49]" />
              <span>Hỏi đáp cùng Nhật ký Lumina</span>
            </span>
            {chatHistory.length > 0 && (
              <button
                type="button"
                onClick={() => setChatHistory([])}
                className="text-[10px] tracking-[0.12em] uppercase text-[#8C8275] hover:text-[#1C1B19] cursor-pointer"
              >
                Làm mới
              </button>
            )}
          </div>

          {/* Starter Prompts */}
          <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
            {STARTER_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => handleAsk(sp)}
                disabled={isAsking || posts.length === 0}
                className="min-h-[40px] sm:min-h-[36px] px-3 border border-[#E2DDD5] bg-white hover:border-[#8A6B49] disabled:opacity-45 text-[11px] text-[#1C1B19] transition-colors cursor-pointer text-left whitespace-nowrap shrink-0 sm:whitespace-normal sm:shrink"
              >
                {sp}
              </button>
            ))}
          </div>

          {/* Chat Thread */}
          {chatHistory.length > 0 && (
            <div className="max-h-72 overflow-y-auto space-y-3 bg-white border border-[#E2DDD5] p-3.5">
              {chatHistory.map((turn, idx) => (
                <div
                  key={idx}
                  className={`space-y-1 ${
                    turn.role === "user"
                      ? "border-b border-[#F0ECE4] pb-2.5"
                      : "pb-1"
                  }`}
                >
                  <p className="text-[10px] tracking-[0.14em] uppercase text-[#8A6B49]">
                    {turn.role === "user" ? "Bạn" : "Lumina AI"}
                  </p>
                  <p className="text-[13px] text-[#1C1B19] leading-relaxed whitespace-pre-line">
                    {turn.text}
                  </p>
                </div>
              ))}
              {isAsking && (
                <div className="flex items-center gap-2 text-[12px] text-[#8C8275] pt-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8A6B49]" />
                  <span>Lumina AI đang tra cứu các khoảnh khắc...</span>
                </div>
              )}
            </div>
          )}

          {chatError && (
            <div className="border border-[#8B2E2E]/40 bg-white p-3 text-[12px] text-[#8B2E2E]">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk(question);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Đặt câu hỏi về bộ ảnh hoặc nhờ gợi ý caption..."
              className="flex-1 min-w-0 min-h-[44px] px-3.5 border border-[#E2DDD5] bg-white text-[16px] sm:text-[13px] text-[#1C1B19] placeholder:text-[#8C8275] focus:outline-none focus:border-[#8A6B49]"
            />
            <button
              type="submit"
              disabled={!question.trim() || isAsking || posts.length === 0}
              className="min-h-[44px] px-4 bg-[#1C1B19] hover:bg-[#8A6B49] disabled:opacity-40 text-white text-[11px] font-medium tracking-[0.14em] uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              {isAsking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">Hỏi AI</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

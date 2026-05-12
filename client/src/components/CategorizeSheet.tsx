import { motion, AnimatePresence } from "framer-motion";
import { Mic, Send, Sparkles, Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Note } from "@shared/data";
import { avatarFor } from "@shared/data";
import { useSpeech } from "@/lib/useSpeech";
import { useApp } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";
import { categorizeNote } from "@/lib/ai-stub";

type Candidate = {
  folderId: string;
  folderName: string;
  confidence: number;
  reason: string;
  keywords: string[];
};

type Phase = "input" | "thinking" | "result" | "done";

/**
 * Bottom-sheet version of the categorize modal.
 * Slides up from the bottom, taking ~70% of viewport height.
 */
export function CategorizeSheet({
  note,
  onClose,
}: {
  note: Note | null;
  onClose: () => void;
}) {
  const { folders, assignNote, unassignNote } = useApp();
  const { toast } = useToast();

  const [phase, setPhase] = useState<Phase>("input");
  const [text, setText] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [chosen, setChosen] = useState<Candidate | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const submittedRef = useRef(false);

  const speech = useSpeech({
    onFirstWord: () => setPhase((p) => (p === "input" ? "thinking" : p)),
    onAutoSubmit: (transcript) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      runCategorize(transcript);
    },
  });

  useEffect(() => {
    if (note) {
      setPhase("input");
      setText("");
      setCandidates([]);
      setChosen(null);
      submittedRef.current = false;
      speech.reset();
    }
    return () => { try { speech.stop(); } catch {} };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id]);

  // Lock body scroll while sheet is open
  useEffect(() => {
    if (!note) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [note]);

  const liveText = (speech.finalText + " " + speech.interim).trim();
  const effectiveText = liveText || text;

  async function runCategorize(utteranceOverride?: string) {
    if (!note) return;
    const utterance = utteranceOverride ?? effectiveText;
    setPhase("thinking");
    try {
      const data = await categorizeNote(note.id, utterance);
      const sorted = (data.candidates || []).sort((a, b) => b.confidence - a.confidence);
      setCandidates(sorted);
      setChosen(sorted[0] ?? null);
      setPhase("result");
    } catch (e) {
      console.error(e);
      const fb = { folderId: "aesthetic", folderName: "审美积累", confidence: 0.7, reason: "回退建议", keywords: [] };
      setCandidates([fb]);
      setChosen(fb);
      setPhase("result");
    }
  }

  function commitToFolder(folderId: string, folderName: string) {
    if (!note) return;
    assignNote(note.id, folderId);
    setPhase("done");
    toast({
      title: `已添加到「${folderName}」`,
      description: "正在为你重新生成收藏夹总结…",
      action: (
        <button
          onClick={() => { unassignNote(note.id); toast({ title: "已撤销" }); }}
          className="text-xs px-2 py-1 rounded-md bg-[#F5F5F5] hover:bg-[#EEE]"
        >
          撤销
        </button>
      ),
    });
    setTimeout(() => {
      onClose();
      window.location.hash = `/folder/${folderId}`;
    }, 1000);
  }

  function confirm() { if (chosen) commitToFolder(chosen.folderId, chosen.folderName); }
  function quickPick(folderId: string) {
    const f = folders.find((x) => x.id === folderId);
    if (!f) return;
    commitToFolder(folderId, f.name);
  }

  return (
    <AnimatePresence>
      {note && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          data-testid="categorize-sheet-overlay"
        >
          <motion.div
            className="relative w-full max-w-[480px] bg-white rounded-t-[18px] overflow-hidden"
            style={{ maxHeight: "85vh" }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "tween", duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            data-testid="categorize-sheet"
          >
            {/* Grabber */}
            <div className="pt-2 pb-1 flex justify-center">
              <div className="w-9 h-1 rounded-full bg-[#E5E5E5]" />
            </div>

            {/* Header */}
            <div className="px-5 pt-1 pb-3 flex items-center justify-between">
              <h3 className="text-[16px] font-semibold text-[#222]">添加到收藏夹</h3>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-[#F5F5F5] flex items-center justify-center"
                aria-label="关闭"
              >
                <X className="w-4 h-4 text-[#666]" strokeWidth={2.5} />
              </button>
            </div>

            <div className="overflow-y-auto no-scrollbar px-5 pb-6" style={{ maxHeight: "calc(85vh - 56px)" }}>
              {/* Preview chip */}
              <div className="flex gap-3 p-3 rounded-[12px] bg-[#FAFAFA] border border-[#F0F0F0]">
                <img src={note.cover} className="w-14 h-14 rounded-[10px] object-cover flex-shrink-0" alt="" />
                <div className="min-w-0">
                  <p className="text-[11px] text-[#999]">这篇笔记</p>
                  <h4 className="text-[13px] font-semibold leading-snug text-[#222] line-clamp-2 mt-0.5">{note.title}</h4>
                  <div className="text-[11px] text-[#999] mt-1 inline-flex items-center gap-1">
                    <img src={avatarFor(note.author, note.avatar)} className="w-3.5 h-3.5 rounded-full" alt="" />
                    <span>{note.author} · {note.platform}</span>
                  </div>
                </div>
              </div>

              <AnimatePresence mode="wait">
                {phase === "input" && (
                  <motion.div key="input"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="pt-5"
                  >
                    {/* Mic */}
                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onMouseDown={() => speech.start()}
                        onMouseUp={() => speech.stop()}
                        onMouseLeave={() => speech.listening && speech.stop()}
                        onTouchStart={(e) => { e.preventDefault(); speech.start(); }}
                        onTouchEnd={() => speech.stop()}
                        onClick={() => { if (speech.listening) speech.stop(); }}
                        className={
                          "w-[88px] h-[88px] rounded-full text-white inline-flex items-center justify-center select-none " +
                          (speech.listening ? "mic-listen" : "mic-breathe")
                        }
                        style={{ backgroundColor: "#FF2442" }}
                        aria-label="按住说话"
                        data-testid="button-mic"
                      >
                        <Mic className="w-8 h-8" />
                      </button>
                      <p className="mt-3 text-[12px] text-[#999]">
                        {speech.listening ? (
                          <span className="text-[#FF2442] font-medium">正在听… 说完自动提交</span>
                        ) : speech.supported ? (
                          <>按住说话，例如「加到审美积累」</>
                        ) : (
                          <>当前浏览器不支持语音，直接打字也可以</>
                        )}
                      </p>
                      {speech.listening && (
                        <div className="mt-3 flex items-end gap-1 h-6">
                          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                            <span key={i} className="w-1 rounded-full wave-bar"
                              style={{ height: 20, animationDelay: `${i * 0.08}s`, backgroundColor: "#FF2442" }} />
                          ))}
                        </div>
                      )}
                      {liveText && (
                        <div className="mt-3 w-full px-3 py-2 rounded-[10px] bg-[#FFF1F3] text-[13px] text-[#FF2442] fade-up">
                          {liveText}
                        </div>
                      )}
                    </div>

                    {/* Text fallback */}
                    <div className="mt-5">
                      <p className="text-[11px] text-[#999] mb-1.5">或者直接打字告诉我…</p>
                      <div className="flex items-end gap-2">
                        <textarea
                          ref={inputRef}
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder="比如「加到审美积累，这个跟侘寂那篇有点像」"
                          rows={2}
                          className="flex-1 resize-none rounded-[12px] border border-[#EEE] bg-white px-3 py-2 text-[13px] placeholder:text-[#BBB] focus:outline-none focus:ring-2 focus:ring-[#FF2442]/30"
                          data-testid="textarea-utterance"
                        />
                        <button
                          type="button"
                          onClick={() => runCategorize()}
                          disabled={!effectiveText && !note}
                          className="h-10 px-4 rounded-full bg-[#FF2442] text-white text-[13px] font-medium disabled:opacity-50"
                          data-testid="button-submit-categorize"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                      {speech.error && (
                        <p className="text-[11px] text-[#FF2442] mt-1.5">{speech.error}</p>
                      )}
                    </div>

                    {/* Quick pick pills */}
                    <div className="mt-5 pt-4 border-t border-[#F0F0F0]">
                      <p className="text-[11px] text-[#999] mb-2">不想说话？直接选一个收藏夹</p>
                      <div className="flex flex-wrap gap-2" data-testid="quick-pick">
                        {folders.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => quickPick(f.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5F5F5] text-[#222] hover:bg-[#EEE] transition text-[12px]"
                            data-testid={`button-quickpick-${f.id}`}
                          >
                            <span>{f.emoji}</span>
                            <span>{f.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}

                {phase === "thinking" && (
                  <motion.div key="thinking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="py-6">
                    <div className="flex flex-col items-center">
                      <Sparkles className="w-9 h-9 animate-pulse" color="#FF2442" />
                      <p className="mt-3 text-[13px] font-medium text-[#222]">正在匹配收藏夹…</p>
                      <p className="text-[11px] text-[#999] mt-1">读懂笔记，比对你的口述</p>
                    </div>
                    <div className="mt-5 space-y-2">
                      {[0, 1, 2].map((i) => (
                        <div key={i} className="w-full rounded-[12px] border border-[#F0F0F0] bg-white p-3 animate-pulse">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <div className="w-5 h-5 rounded-md bg-[#F5F5F5] shrink-0" />
                              <div className="h-3 bg-[#F5F5F5] rounded w-24" />
                            </div>
                            <div className="w-14 h-1.5 rounded-full bg-[#F5F5F5]" />
                          </div>
                          <div className="h-2.5 bg-[#F5F5F5] rounded w-3/4 mt-2.5" />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {phase === "result" && (
                  <motion.div key="result"
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="pt-4 space-y-2"
                  >
                    <p className="text-[11px] text-[#999]">我找到这些候选，置信度从高到低：</p>
                    {candidates.slice(0, 3).map((c, idx) => {
                      const folder = folders.find((f) => f.id === c.folderId);
                      const selected = chosen?.folderId === c.folderId;
                      return (
                        <button
                          key={c.folderId + idx}
                          type="button"
                          onClick={() => setChosen(c)}
                          className={
                            "w-full text-left rounded-[12px] border p-3 transition " +
                            (selected ? "border-[#FF2442] bg-[#FFF8F9]" : "border-[#F0F0F0] bg-white")
                          }
                          data-testid={`button-candidate-${c.folderId}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-lg shrink-0">{folder?.emoji ?? "📁"}</span>
                              <span className="font-medium text-[13px] truncate text-[#222]">{c.folderName}</span>
                              {selected && <Check className="w-4 h-4 shrink-0" color="#FF2442" />}
                            </div>
                            <ConfidenceBar value={c.confidence} />
                          </div>
                          <p className="text-[12px] text-[#999] mt-1.5 leading-relaxed">{c.reason}</p>
                          {c.keywords?.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {c.keywords.map((k) => (
                                <span key={k} className="text-[10px] px-2 py-0.5 rounded-full bg-[#FFF1F3] text-[#FF2442] font-medium">
                                  # {k}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      );
                    })}
                    <div className="flex gap-2 pt-2">
                      <button
                        type="button"
                        className="flex-1 h-10 rounded-full border border-[#EEE] bg-white text-[13px] text-[#222]"
                        onClick={() => { submittedRef.current = false; setPhase("input"); }}
                        data-testid="button-redo"
                      >
                        重说一遍
                      </button>
                      <button
                        type="button"
                        onClick={confirm}
                        className="flex-1 h-10 rounded-full bg-[#FF2442] text-white text-[13px] font-medium disabled:opacity-50"
                        disabled={!chosen}
                        data-testid="button-confirm"
                      >
                        就放这里
                      </button>
                    </div>
                  </motion.div>
                )}

                {phase === "done" && (
                  <motion.div key="done" className="py-10 flex flex-col items-center"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <motion.div
                      initial={{ y: 0, scale: 1, opacity: 1 }}
                      animate={{ y: -36, scale: 0.78, opacity: 0 }}
                      transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <img src={note.cover} className="w-20 h-20 rounded-[14px] object-cover" alt="" />
                    </motion.div>
                    <motion.p className="mt-3 text-[13px] font-medium" style={{ color: "#FF2442" }}
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }}
                    >
                      飞入「{chosen?.folderName ?? "收藏夹"}」收藏夹 ✨
                    </motion.p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100);
  return (
    <div className="flex items-center gap-2 shrink-0">
      <div className="w-14 h-1.5 rounded-full bg-[#F0F0F0] overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: "#FF2442" }} />
      </div>
      <span className="text-[11px] tabular-nums text-[#666] w-7 text-right">{pct}%</span>
    </div>
  );
}

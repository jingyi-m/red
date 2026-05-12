import type { Note } from "@shared/data";
import { avatarFor, likesFor, formatLikes } from "@shared/data";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, MoreHorizontal, Heart, Star, MessageCircle, Send, Sparkles, ArrowRight, ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import { Link } from "wouter";

/**
 * Full-screen note detail overlay, slides up from bottom.
 * Mirrors the Xiaohongshu reader UX with our 集味 AI section embedded.
 */
export function NoteDetailSheet({
  note,
  onClose,
  onOpenCollect,
}: {
  note: Note | null;
  onClose: () => void;
  onOpenCollect: (note: Note) => void;
}) {
  const { folders, newlyAssigned } = useApp();
  const [liked, setLiked] = useState(false);

  // Reset like state per note open
  useEffect(() => {
    if (note) setLiked(false);
  }, [note?.id]);

  // Lock body scroll while sheet is open
  useEffect(() => {
    if (!note) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [note]);

  // Compute current folder (either pre-categorized or just assigned)
  const assignedFolderId = note
    ? (newlyAssigned[note.id] ?? note.folderId ?? null)
    : null;
  const assignedFolder = assignedFolderId
    ? folders.find((f) => f.id === assignedFolderId)
    : null;

  const baseLikes = note ? likesFor(note.id, note.likes) : 0;
  const likeCount = baseLikes + (liked ? 1 : 0);
  // Concepts: derive 3 short tags from note.summary if not provided
  const concepts =
    note?.concepts ?? deriveConcepts(note?.summary ?? [], note?.title ?? "");

  return (
    <AnimatePresence>
      {note && (
        <motion.div
          className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/35"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          data-testid="note-detail-overlay"
        >
          <motion.div
            className="relative w-full max-w-[480px] bg-white flex flex-col overflow-hidden"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "tween", duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            data-testid="note-detail-sheet"
          >
            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto no-scrollbar pb-[72px]">
              {/* Cover */}
              <div className="relative w-full bg-[#F5F5F5]">
                <img src={note.cover} className="w-full max-h-[420px] object-cover" alt="" />
                {/* Floating top buttons */}
                <button
                  type="button"
                  onClick={onClose}
                  className="absolute top-3 left-3 w-9 h-9 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center"
                  aria-label="返回"
                  data-testid="button-detail-close"
                >
                  <ChevronLeft className="w-5 h-5 text-white" strokeWidth={2.5} />
                </button>
                <button
                  type="button"
                  className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/35 backdrop-blur-sm flex items-center justify-center"
                  aria-label="更多"
                >
                  <MoreHorizontal className="w-5 h-5 text-white" strokeWidth={2.5} />
                </button>
              </div>

              {/* Author row */}
              <div className="flex items-center gap-3 px-4 pt-3 pb-2">
                <img
                  src={avatarFor(note.author, note.avatar)}
                  alt=""
                  className="w-9 h-9 rounded-full object-cover bg-[#F5F5F5]"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-medium text-[#222] truncate">{note.author}</div>
                  <div className="text-[11px] text-[#999]">{note.date}</div>
                </div>
                <button
                  type="button"
                  className="px-3.5 py-1 rounded-full border border-[#FF2442] text-[#FF2442] text-[12px] font-medium hover:bg-[#FFF1F3]"
                >
                  关注
                </button>
              </div>

              {/* Title */}
              <h1 className="px-4 pt-1 text-[17px] font-bold leading-snug text-[#222] text-pretty">
                {note.title}
              </h1>

              {/* Body */}
              <div className="px-4 pt-2 text-[14px] leading-[1.75] text-[#333] text-pretty whitespace-pre-line">
                {note.body}
              </div>

              {/* Platform tag */}
              <div className="px-4 pt-3">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#F5F5F5] text-[#666] text-[11px]">
                  来自 {note.platform}
                </span>
              </div>

              {/* Jiwei AI block */}
              <div className="px-4 pt-5">
                <div className="rounded-[14px] bg-[#FAFAFA] border border-[#F0F0F0] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4" color="#FF2442" strokeWidth={2.5} />
                      <span className="text-[13px] font-semibold text-[#222]">集味 AI</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white border border-[#EEE] text-[#999]">
                        Beta
                      </span>
                    </div>
                    <span className="text-[11px] text-[#999]">
                      {assignedFolder ? (
                        <>已归入「{assignedFolder.name}」</>
                      ) : (
                        <>还未归类</>
                      )}
                    </span>
                  </div>

                  {/* Bullets */}
                  <ul className="mt-3 space-y-1.5">
                    {note.summary.map((s, i) => (
                      <li key={i} className="flex gap-2 text-[13px] leading-[1.65] text-[#333]">
                        <span className="text-[#FF2442] mt-[1px]">•</span>
                        <span className="text-pretty">{s}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Concept tags */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {concepts.map((c) => (
                      <span
                        key={c}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#EEE] text-[#666]"
                      >
                        # {c}
                      </span>
                    ))}
                  </div>

                  {/* Action */}
                  <div className="mt-4">
                    {assignedFolder ? (
                      <Link
                        href={`/folder/${assignedFolder.id}`}
                        className="inline-flex items-center justify-between w-full px-4 py-2.5 rounded-full bg-white border border-[#EEE] text-[13px] text-[#222] font-medium"
                        data-testid="button-detail-goto-folder"
                      >
                        <span>去看「{assignedFolder.name}」</span>
                        <ArrowRight className="w-4 h-4 text-[#999]" />
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenCollect(note)}
                        className="inline-flex items-center justify-center w-full px-4 py-2.5 rounded-full bg-[#FF2442] text-white text-[13px] font-medium hover:opacity-95 shadow-[0_3px_8px_rgba(255,36,66,0.28)]"
                        data-testid="button-detail-collect"
                      >
                        收藏并归类
                      </button>
                    )}
                  </div>
                </div>

                {/* Open original on Xiaohongshu */}
                {note.sourceUrl && (
                  <button
                    type="button"
                    onClick={() => window.open(note.sourceUrl, "_blank", "noopener,noreferrer")}
                    className="mt-3 inline-flex items-center justify-center gap-1.5 w-full px-4 py-2.5 rounded-full bg-white border border-[#FF2442] text-[13px] font-medium text-[#FF2442] hover:bg-[#FFF1F3]"
                    data-testid="button-open-source"
                  >
                    <span>📍</span>
                    <span>去小红书看原文</span>
                    <ExternalLink className="w-3.5 h-3.5" strokeWidth={2.2} />
                  </button>
                )}
              </div>

              {/* footer space */}
              <div className="h-8" />
            </div>

            {/* Bottom action bar (XHS 四件套) */}
            <div className="absolute bottom-0 left-0 right-0 z-10 bg-white border-t border-[#F0F0F0] px-3 py-2.5 flex items-center gap-2">
              <div className="flex-1 h-9 px-3.5 rounded-full bg-[#F5F5F5] text-[12px] text-[#999] flex items-center">
                留下你的评论...
              </div>
              <div className="flex items-center gap-3 pl-1 pr-1">
                <button
                  type="button"
                  onClick={() => setLiked((v) => !v)}
                  className="inline-flex flex-col items-center"
                  aria-label="点赞"
                  data-testid="button-detail-like"
                >
                  <Heart
                    className="w-[22px] h-[22px]"
                    color={liked ? "#FF2442" : "#222"}
                    fill={liked ? "#FF2442" : "none"}
                    strokeWidth={2}
                  />
                  <span className={"text-[10px] " + (liked ? "text-[#FF2442]" : "text-[#666]")}>
                    {formatLikes(likeCount)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCollect(note)}
                  className="inline-flex flex-col items-center"
                  aria-label="收藏"
                  data-testid="button-detail-collect-icon"
                >
                  <Star
                    className="w-[22px] h-[22px]"
                    color={assignedFolder ? "#F5C24A" : "#222"}
                    fill={assignedFolder ? "#F5C24A" : "none"}
                    strokeWidth={2}
                  />
                  <span className="text-[10px] text-[#666]">
                    {assignedFolder ? "已收藏" : "收藏"}
                  </span>
                </button>
                <button type="button" className="inline-flex flex-col items-center" aria-label="评论">
                  <MessageCircle className="w-[22px] h-[22px]" color="#222" strokeWidth={2} />
                  <span className="text-[10px] text-[#666]">128</span>
                </button>
                <button type="button" className="inline-flex flex-col items-center" aria-label="分享">
                  <Send className="w-[22px] h-[22px]" color="#222" strokeWidth={2} />
                  <span className="text-[10px] text-[#666]">分享</span>
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function deriveConcepts(summary: string[], _title: string): string[] {
  // Pull short noun-ish snippets from summary bullets; fallback fixed if too few.
  const out: string[] = [];
  for (const s of summary) {
    const m = s.match(/[\u4e00-\u9fa5A-Za-z]+/g) || [];
    for (const w of m) {
      if (w.length >= 2 && w.length <= 6 && !out.includes(w)) {
        out.push(w);
        if (out.length >= 3) return out;
      }
    }
  }
  while (out.length < 3) out.push(["生活", "灵感", "审美"][out.length]);
  return out.slice(0, 3);
}

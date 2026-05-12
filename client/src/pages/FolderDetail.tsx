import { Link, useRoute } from "wouter";
import { useApp } from "@/lib/store";
import { streamSummary } from "@/lib/ai-stub";
import { PERSONALITIES, getSummary, type Personality } from "@/lib/summaries";
import { XhsTabBar } from "@/components/XhsTabBar";
import { NoteCard } from "@/components/NoteCard";
import { NoteDetailSheet } from "@/components/NoteDetailSheet";
import { CategorizeSheet } from "@/components/CategorizeSheet";
import { ChevronLeft, RefreshCw, Sparkles, MoreHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { marked } from "marked";
import type { Note } from "@shared/data";

marked.setOptions({ gfm: true, breaks: true });

type Summary = { text: string; loading: boolean };

export default function FolderDetail() {
  const [, params] = useRoute("/folder/:id");
  const id = (params?.id ?? "").split("?")[0];

  const [autoNewNoteId, setAutoNewNoteId] = useState<string | null>(null);
  const [autoReSummarize, setAutoReSummarize] = useState(false);

  const { folders, notesForFolder, summaries, setSummary, consumeJustAssigned } = useApp();
  const folder = folders.find((f) => f.id === id);
  const notes = notesForFolder(id);
  const summary = summaries[id] as Summary | undefined;
  const startedRef = useRef(false);

  // ─── personality + variant state ──────────────────────────
  const [personality, setPersonality] = useState<Personality>("rational");
  const [variantIndex, setVariantIndex] = useState(0);

  // Detail / categorize sheets reused on this page
  const [detailNote, setDetailNote] = useState<Note | null>(null);
  const [collectNote, setCollectNote] = useState<Note | null>(null);

  useEffect(() => {
    const signal = consumeJustAssigned(id);
    if (signal) {
      setAutoNewNoteId(signal.noteId);
      setAutoReSummarize(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // First load: run summary once
  useEffect(() => {
    if (!folder) return;
    if (startedRef.current) return;
    if (autoReSummarize || !summary) {
      startedRef.current = true;
      runSummary(personality, variantIndex);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folder?.id, autoReSummarize]);

  async function runSummary(p: Personality, v: number) {
    if (!folder) return;
    setSummary(id, "", true);
    await streamSummary(id, p, v, (acc) => {
      setSummary(id, acc, true);
    });
    setSummary(id, getSummary(id, p, v), false);
  }

  function onPersonalityChange(p: Personality) {
    if (p === personality) return;
    setPersonality(p);
    setVariantIndex(0);
    runSummary(p, 0);
  }

  function onResummarize() {
    // toggle variant under the current personality so the result actually changes
    const nextV = (variantIndex + 1) % 2;
    setVariantIndex(nextV);
    runSummary(personality, nextV);
  }

  if (!folder) {
    if (folders.length === 0) return <FolderSkeleton />;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-[#999]">
        <div>这个收藏夹可能还没准备好…</div>
        <Link href="/folders" className="px-4 py-2 rounded-full bg-[#FF2442] text-white text-sm">
          回到我的页面
        </Link>
      </div>
    );
  }

  const hasSummary = !!(summary?.text && summary.text.replace(/\u200B/g, "").trim().length > 0);
  const isLoading = !!summary?.loading;
  const isStreaming = isLoading && hasSummary;
  const isInitialLoading = isLoading && !hasSummary;

  // mosaic covers for header
  const headerCovers = notes.slice(0, 4).map((n) => n.cover);
  while (headerCovers.length < 4) headerCovers.push(folder.cover);

  return (
    <div className="min-h-screen bg-white relative max-w-[480px] mx-auto pb-[80px]">
      {/* Compact header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#F0F0F0]">
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <Link href="/folders" className="w-8 h-8 -ml-1 flex items-center justify-center" data-testid="link-back-folders">
            <ChevronLeft className="w-6 h-6 text-[#222]" strokeWidth={2.5} />
          </Link>
          <div className="text-[15px] font-semibold text-[#222] truncate max-w-[60%]">{folder.name}</div>
          <button className="w-8 h-8 -mr-1 flex items-center justify-center">
            <MoreHorizontal className="w-5 h-5 text-[#222]" />
          </button>
        </div>
      </header>

      {/* Folder hero */}
      <section className="px-4 pt-4">
        <div className="flex items-start gap-3">
          <div className="grid grid-cols-2 gap-[2px] w-[88px] h-[88px] rounded-[10px] overflow-hidden bg-[#F5F5F5] shrink-0">
            {headerCovers.slice(0, 4).map((src, i) => (
              <img key={i} src={src} alt="" className="w-full h-full object-cover" />
            ))}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[18px]">{folder.emoji}</span>
              <h1 className="text-[17px] font-bold text-[#222] truncate">{folder.name}</h1>
            </div>
            <div className="text-[12px] text-[#999] mt-1">{notes.length} 篇笔记</div>
            <p className="text-[12px] text-[#666] mt-1.5 leading-relaxed line-clamp-2">
              {folder.preview}
            </p>
          </div>
        </div>
      </section>

      {/* AI summary card */}
      <section className="px-4 mt-4">
        <div className="rounded-[14px] bg-[#FAFAFA] border border-[#F0F0F0] p-4 relative">
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" color="#FF2442" strokeWidth={2.5} />
              <span className="text-[13px] font-semibold text-[#222]">集味 AI 整理</span>
              {isStreaming && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white border border-[#EEE] text-[#FF2442] ml-1">
                  正在生成…
                </span>
              )}
            </div>
            <button
              onClick={onResummarize}
              disabled={isLoading}
              className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full bg-white border border-[#EEE] text-[#222] disabled:opacity-50"
              data-testid="button-resummarize"
            >
              <RefreshCw className={"w-3 h-3 " + (isLoading ? "animate-spin" : "")} />
              重新总结
            </button>
          </div>

          {/* Personality pills */}
          <div className="mt-3 flex flex-wrap gap-1.5" data-testid="personality-selector">
            {PERSONALITIES.map((p) => {
              const active = p.id === personality;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onPersonalityChange(p.id)}
                  disabled={isLoading && !active}
                  className={
                    "inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] transition " +
                    (active
                      ? "bg-[#FF2442] border-[#FF2442] text-white"
                      : "bg-white border-[#EEE] text-[#666] hover:border-[#FFCBD3]")
                  }
                  data-testid={`personality-${p.id}`}
                  title={p.hint}
                >
                  <span>{p.emoji}</span>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 text-[10.5px] text-[#999]">
            {PERSONALITIES.find((p) => p.id === personality)?.hint}
          </div>

          <div className="relative mt-3 min-h-[180px]" data-testid="summary-body">
            {isInitialLoading && <SummarySkeleton />}
            {hasSummary && (
              <article
                className={
                  "prose prose-sm max-w-none text-[#333] " +
                  "prose-headings:font-bold prose-headings:text-[#222] " +
                  "prose-h2:text-[14px] prose-h2:mt-4 prose-h2:mb-1.5 prose-h2:text-[#FF2442] " +
                  "prose-p:text-[13px] prose-p:leading-relaxed prose-p:text-pretty " +
                  "prose-ol:my-2 prose-ul:my-2 prose-li:my-0.5 prose-li:text-[13px] " +
                  (isStreaming ? "stream-cursor" : "")
                }
                dangerouslySetInnerHTML={{
                  __html: marked.parse(
                    (summary?.text || "").replace(/\u200B/g, "").trimStart(),
                  ) as string,
                }}
              />
            )}
          </div>
        </div>
      </section>

      {/* Notes waterfall */}
      <section className="px-2 mt-5">
        <h2 className="px-2 text-[14px] font-semibold text-[#222] mb-2">
          收藏夹里的笔记 <span className="text-[#999] font-normal">· {notes.length}</span>
        </h2>
        <div className="columns-2 gap-2">
          {notes.map((note, i) => (
            <NoteCard
              key={note.id}
              note={note}
              height={[240, 200, 280, 220, 260, 200][i % 6]}
              uncategorized={autoNewNoteId === note.id}
              onOpen={(n) => setDetailNote(n)}
            />
          ))}
        </div>
      </section>

      <XhsTabBar active="me" />

      <NoteDetailSheet
        note={detailNote}
        onClose={() => setDetailNote(null)}
        onOpenCollect={(n) => {
          setDetailNote(null);
          setTimeout(() => setCollectNote(n), 220);
        }}
      />
      <CategorizeSheet note={collectNote} onClose={() => setCollectNote(null)} />
    </div>
  );
}

function SummarySkeleton() {
  return (
    <div className="animate-pulse space-y-3" data-testid="summary-skeleton">
      <div className="space-y-1.5">
        <div className="h-3 bg-[#F0F0F0] rounded w-20" />
        <div className="h-2.5 bg-[#F0F0F0] rounded w-full" />
        <div className="h-2.5 bg-[#F0F0F0] rounded w-11/12" />
        <div className="h-2.5 bg-[#F0F0F0] rounded w-5/6" />
      </div>
      <div className="space-y-1.5">
        <div className="h-3 bg-[#F0F0F0] rounded w-16" />
        <div className="h-2.5 bg-[#F0F0F0] rounded w-10/12" />
        <div className="h-2.5 bg-[#F0F0F0] rounded w-9/12" />
      </div>
    </div>
  );
}

function FolderSkeleton() {
  return (
    <div className="min-h-screen bg-white max-w-[480px] mx-auto">
      <div className="px-4 pt-10">
        <div className="h-24 rounded-[12px] bg-[#F5F5F5] animate-pulse" />
        <div className="mt-4 rounded-[14px] bg-[#FAFAFA] border border-[#F0F0F0] p-4">
          <SummarySkeleton />
        </div>
      </div>
    </div>
  );
}

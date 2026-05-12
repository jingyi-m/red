import { useApp } from "@/lib/store";
import { NoteCard } from "@/components/NoteCard";
import { NoteDetailSheet } from "@/components/NoteDetailSheet";
import { CategorizeSheet } from "@/components/CategorizeSheet";
import { XhsTopBar } from "@/components/XhsTopBar";
import { XhsTabBar } from "@/components/XhsTabBar";
import { useEffect, useRef, useState } from "react";
import { RefreshCw, Loader2 } from "lucide-react";
import type { Note } from "@shared/data";

const PULL_THRESHOLD = 70; // px

export default function Home() {
  const { homeFeed, reshuffleHome, uncategorizedIds } = useApp();
  const [detailNote, setDetailNote] = useState<Note | null>(null);
  const [collectNote, setCollectNote] = useState<Note | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const [pullY, setPullY] = useState(0);
  const startY = useRef<number | null>(null);

  /** Trigger a reshuffle with a small "小红薯加载中…" loader. */
  function triggerRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    setPullY(PULL_THRESHOLD);
    window.setTimeout(() => {
      reshuffleHome();
      setRefreshing(false);
      setPullY(0);
    }, 850);
  }

  // ─── pull-to-refresh handlers ──────────────────────────────
  function onTouchStart(e: React.TouchEvent) {
    if (window.scrollY > 0) return;
    startY.current = e.touches[0].clientY;
  }
  function onTouchMove(e: React.TouchEvent) {
    if (startY.current == null || refreshing) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy > 0 && window.scrollY <= 0) {
      setPullY(Math.min(dy * 0.5, PULL_THRESHOLD + 30));
    }
  }
  function onTouchEnd() {
    if (startY.current == null) return;
    startY.current = null;
    if (pullY >= PULL_THRESHOLD && !refreshing) {
      triggerRefresh();
    } else if (!refreshing) {
      setPullY(0);
    }
  }

  // ─── wheel-based pull (desktop) ────────────────────────────
  useEffect(() => {
    let wheelAccum = 0;
    let resetTimer: number | null = null;
    function onWheel(e: WheelEvent) {
      if (refreshing) return;
      if (window.scrollY > 0) {
        wheelAccum = 0;
        return;
      }
      // Negative deltaY = wheel up; user is trying to scroll past the top.
      if (e.deltaY < 0) {
        wheelAccum += Math.abs(e.deltaY);
        const next = Math.min(wheelAccum * 0.6, PULL_THRESHOLD + 30);
        setPullY(next);
        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(() => {
          if (wheelAccum >= PULL_THRESHOLD * 1.4) {
            wheelAccum = 0;
            triggerRefresh();
          } else {
            wheelAccum = 0;
            setPullY(0);
          }
        }, 180);
      }
    }
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, [refreshing]);

  // Vary card image heights so the waterfall looks natural.
  const heights = [240, 200, 280, 220, 260, 200, 240, 290, 220, 250];

  return (
    <div className="min-h-screen bg-white relative max-w-[480px] mx-auto pb-[64px]">
      <XhsTopBar activeTab="discover" />

      {/* Pull-to-refresh indicator */}
      <div
        className="overflow-hidden transition-[height] duration-200 ease-out flex items-center justify-center"
        style={{ height: pullY }}
        aria-hidden={pullY === 0}
      >
        <div className="flex items-center gap-2 text-[12px] text-[#999] pt-2">
          {refreshing ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF2442]" />
          ) : (
            <RefreshCw
              className="w-3.5 h-3.5 transition-transform"
              style={{
                transform: `rotate(${Math.min(180, (pullY / PULL_THRESHOLD) * 180)}deg)`,
                color: pullY >= PULL_THRESHOLD ? "#FF2442" : "#999",
              }}
            />
          )}
          <span className={refreshing ? "text-[#FF2442]" : ""}>
            {refreshing
              ? "小红薯加载中…"
              : pullY >= PULL_THRESHOLD
                ? "松开刷新"
                : "下拉刷新"}
          </span>
        </div>
      </div>

      {/* "换一批" desktop-friendly button */}
      <div className="px-4 -mt-1 flex justify-end">
        <button
          type="button"
          onClick={triggerRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1 text-[12px] text-[#FF2442] py-1 pr-0.5 disabled:opacity-50"
          data-testid="button-reshuffle"
        >
          <RefreshCw
            className={"w-3 h-3 " + (refreshing ? "animate-spin" : "")}
            strokeWidth={2.5}
          />
          换一批
        </button>
      </div>

      {/* Waterfall feed */}
      <main
        className="px-2 pt-2"
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <div className="columns-2 gap-2">
          {homeFeed.map((note, i) => (
            <NoteCard
              key={note.id}
              note={note}
              uncategorized={uncategorizedIds.has(note.id)}
              height={heights[i % heights.length]}
              onOpen={(n) => setDetailNote(n)}
            />
          ))}
        </div>

        {homeFeed.length === 0 && (
          <div className="text-center text-[13px] text-[#999] py-12">还没有内容</div>
        )}
      </main>

      <XhsTabBar active="home" />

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

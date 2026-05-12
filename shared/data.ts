// v4 data adapter for 集味.
//
// All notes/folders are sourced from `data-v4.ts` (30 fully-written
// Xiaohongshu-style notes + 3 folders + USER_PROFILE).  We re-export
// them here as the shared `Note`/`Folder` types the rest of the app
// already speaks, adding a small back-compat layer so v3-era component
// code keeps working unchanged (e.g. `note.summary`, `note.url`,
// `note.date`, `note.platform`, `note.avatar`, `folder.emoji`,
// `folder.cover`, `folder.preview`).
//
// Nothing in the codebase should reach into `data-v4.ts` directly —
// always import from `@shared/data`.

import {
  FOLDERS as V4_FOLDERS,
  NOTES as V4_NOTES,
  USER_PROFILE as V4_USER_PROFILE,
} from "./data-v4";
import type { Note as V4Note, Folder as V4Folder } from "./data-v4";

export type Platform = "小红书" | "即刻" | "Notion" | "微信公众号" | "X";

export interface Note {
  id: string;
  title: string;
  author: string;
  platform: Platform;
  body: string;
  url: string;
  date: string;            // ISO yyyy-mm-dd
  cover: string;
  summary: string[];       // 3 bullet points (mapped from aiSummary.points)
  folderId: string | null; // null = uncategorized (overridden in store)
  likes?: number;
  collects?: number;
  avatar?: string;
  concepts?: string[];
  /** v4 extras retained for new features */
  sourceUrl: string;       // e.g. small red book search-result URL
  source: "小红书";
}

/** Deterministic avatar fallback for authors without one. */
export function avatarFor(author: string, override?: string): string {
  if (override) return override;
  const seed = encodeURIComponent(author);
  return `https://api.dicebear.com/9.x/thumbs/svg?seed=${seed}&backgroundType=gradientLinear&backgroundColor=ffd5dc,fff1f3,ffe0c2,d6e4ff`;
}

/** Stable, deterministic likes count when none provided. */
export function likesFor(noteId: string, override?: number): number {
  if (typeof override === "number") return override;
  let h = 2166136261;
  for (let i = 0; i < noteId.length; i++) {
    h ^= noteId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 9000) + 80;
}

/** Format likes like XHS: 1.2w for ≥10000. */
export function formatLikes(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "w";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

export interface Folder {
  id: string;
  name: string;
  description: string;
  emoji: string;
  cover: string;
  preview: string;
}

/** Per-folder visual metadata that v4 dropped — we keep it here. */
const FOLDER_META: Record<string, { emoji: string; cover: string; preview: string }> = {
  aesthetic: {
    emoji: "🎨",
    cover:
      "https://images.unsplash.com/photo-1528459801416-a9e53bbf4e17?w=900&q=80&auto=format&fit=crop",
    preview: "从侘寂到极简，一场关于「留白」与「克制」的东方美学旅行。",
  },
  product: {
    emoji: "🧭",
    cover:
      "https://images.unsplash.com/photo-1551434678-e076c223a692?w=900&q=80&auto=format&fit=crop",
    preview: "当 AI 重塑工作流，产品经理要重新理解「用户雇佣产品做什么」。",
  },
  life: {
    emoji: "🌿",
    cover:
      "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=900&q=80&auto=format&fit=crop",
    preview: "把日子过得有滋有味，从一杯精心冲煮的咖啡和一次没有目的的漫步开始。",
  },
};

export const FOLDERS: Folder[] = V4_FOLDERS.map((f: V4Folder) => ({
  id: f.id,
  name: f.name,
  description: f.description,
  ...FOLDER_META[f.id],
}));

/** Convert ISO 8601 date string (data-v4 uses full timestamps) → yyyy-mm-dd. */
function toShortDate(iso: string): string {
  return iso.slice(0, 10);
}

/** Adapt one v4 note into the unified `Note` type. */
function adapt(n: V4Note): Note {
  return {
    id: n.id,
    title: n.title,
    author: n.author,
    platform: n.source, // always "小红书" in v4
    body: n.body,
    url: n.sourceUrl,
    date: toShortDate(n.collectedAt),
    cover: n.cover,
    summary: n.aiSummary.points,
    concepts: n.aiSummary.concepts,
    folderId: n.folderId,
    likes: n.likes,
    collects: n.collects,
    avatar: n.authorAvatar,
    sourceUrl: n.sourceUrl,
    source: n.source,
  };
}

/** Full 30-note pool, pre-categorized. */
export const NOTES: Note[] = V4_NOTES.map(adapt);

/**
 * v4 ships every note pre-categorized.  The store overrides 2-3 of
 * them to `unassigned: true` at runtime so the categorize flow remains
 * demoable; this constant just exposes the pool itself.  Components
 * should prefer the `useUncategorized()` hook in `store.tsx`.
 */
export const UNCATEGORIZED_NOTES: Note[] = [];

export function getAllNotes(): Note[] {
  return NOTES;
}

/** User profile (for /folders). */
export const USER_PROFILE = V4_USER_PROFILE;

/** Convenience helpers for v4 features. */
export function notesByFolder(folderId: string): Note[] {
  return NOTES.filter((n) => n.folderId === folderId);
}

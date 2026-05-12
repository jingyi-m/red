// Client-side stubs for categorize + personality-aware summarize.
//
// The app is fully static — there is no `/api/*` route.  Both flows
// resolve through these functions, with artificial latency so the
// "AI is thinking" / streaming UX stays intact.

import { FOLDERS, NOTES, getAllNotes } from "@shared/data";
import type { Note } from "@shared/data";
import { getSummary, type Personality } from "./summaries";

export type { Personality } from "./summaries";

export type Candidate = {
  folderId: string;
  folderName: string;
  confidence: number;
  reason: string;
  keywords: string[];
};

const FOLDER_KEYWORDS: Record<string, { kws: string[]; reason: string; tag: string[] }> = {
  aesthetic: {
    kws: ["美", "色", "侘", "design", "极简", "意境", "传统色", "留白", "材质", "视觉", "审美", "色彩", "宋瓷", "莫兰迪", "茶道", "构图"],
    reason: "提到视觉、色彩、留白或美学的眼光",
    tag: ["美学", "视觉"],
  },
  product: {
    kws: ["产品", "ai", "用户", "pmf", "工作流", "工具", "jtbd", "访谈", "用户研究", "增长", "护城河", "sprint", "判断"],
    reason: "关于产品、AI 工具或工作流",
    tag: ["产品", "AI"],
  },
  life: {
    kws: ["生活", "咖啡", "散步", "漫步", "晨", "断舍离", "仪式", "独处", "慢", "城市", "独居", "植物", "阅读", "节气", "饮食"],
    reason: "涉及生活方式与日常仪式",
    tag: ["生活"],
  },
};

/** Categorize via keyword scoring + utterance hint. Resolves after ~520ms. */
export async function categorizeNote(
  noteId: string,
  utterance: string,
): Promise<{ candidates: Candidate[] }> {
  const note = getAllNotes().find((n) => n.id === noteId);
  if (!note) return { candidates: [] };

  const text = (
    note.title +
    " " +
    note.summary.join(" ") +
    " " +
    note.body +
    " " +
    (utterance ?? "")
  ).toLowerCase();

  const scored = Object.entries(FOLDER_KEYWORDS).map(([folderId, { kws, reason, tag }]) => {
    const hits = kws.reduce((s, k) => s + (text.includes(k.toLowerCase()) ? 1 : 0), 0);
    const folder = FOLDERS.find((f) => f.id === folderId)!;
    let bias = 0;
    if (utterance && utterance.includes(folder.name)) bias = 4;
    const base = 0.45 + 0.07 * (hits + bias);
    return {
      folderId,
      folderName: folder.name,
      confidence: Math.min(0.97, base),
      reason,
      keywords: tag,
    };
  });

  scored.sort((a, b) => b.confidence - a.confidence);
  await new Promise((r) => setTimeout(r, 520));
  return { candidates: scored };
}

/**
 * Stream a personality-aware summary chunk-by-chunk.
 *
 * @param folderId      folder to summarize
 * @param personality   one of the 4 voices
 * @param variantIndex  which variant of that voice (rotating between
 *                      2 hand-written variants per personality/folder)
 * @param onChunk       callback fired with the accumulated text as it
 *                      streams in (used to drive the typing animation)
 * @param signal        optional abort signal
 */
export async function streamSummary(
  folderId: string,
  personality: Personality,
  variantIndex: number,
  onChunk: (acc: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const text = getSummary(folderId, personality, variantIndex);

  // simulate streaming
  let acc = "";
  const step = Math.max(3, Math.floor(text.length / 90));
  for (let i = 0; i < text.length; i += step) {
    if (signal?.aborted) break;
    acc = text.slice(0, Math.min(text.length, i + step));
    onChunk(acc);
    await new Promise((r) => setTimeout(r, 22));
  }
  acc = text;
  onChunk(acc);
  return acc;
}

// Keep a reference to NOTES so tree-shaking doesn't drop the import when
// other files start using only `getAllNotes`.
export const __NOTES_REF__ = NOTES.length;

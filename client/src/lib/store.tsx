import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { Note, Folder } from "@shared/data";
import { FOLDERS as SEED_FOLDERS, NOTES as SEED_NOTES } from "@shared/data";

type EnrichedFolder = Folder & { noteCount: number; lastUpdated: string | null };

/** Notes flagged as un-categorized for the demo (so the categorize flow has something to do). */
const UNCATEGORIZED_TARGET = 3;

type State = {
  folders: EnrichedFolder[];
  /** Every note in the pool (pre-categorized as in data-v4) */
  pool: Note[];
  /** Notes flagged as "still uncategorized" for the demo */
  uncategorizedIds: Set<string>;
  /** When the user explicitly assigns one of the uncategorized notes */
  newlyAssigned: Record<string, string>;
  /** Currently displayed 10-note feed for Home */
  homeFeed: Note[];
  summaries: Record<string, { text: string; loading: boolean }>;
};

type Ctx = State & {
  reshuffleHome: () => void;
  assignNote: (noteId: string, folderId: string) => void;
  unassignNote: (noteId: string) => void;
  setSummary: (folderId: string, text: string, loading: boolean) => void;
  notesForFolder: (folderId: string) => Note[];
  /** Effective folderId after taking unassigned override + new assignment into account */
  effectiveFolderId: (note: Note) => string | null;
  justAssigned: { folderId: string; noteId: string; ts: number } | null;
  consumeJustAssigned: (folderId: string) => { noteId: string } | null;
};

const AppContext = createContext<Ctx | null>(null);

/** Stable Fisher-Yates with seeded RNG. */
function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pick `count` notes per folder, then interleave so topics are roughly balanced. */
function sampleBalanced(notes: Note[], total: number, rng: () => number): Note[] {
  // 3 folders, target distribution roughly 3-4-3 or 4-3-3 (depending on remainder)
  const byFolder: Record<string, Note[]> = {};
  for (const n of notes) {
    const k = n.folderId ?? "_";
    (byFolder[k] ||= []).push(n);
  }
  const keys = Object.keys(byFolder);
  // distribute total across keys, +1 to the first (remainder % keys.length) keys
  const base = Math.floor(total / keys.length);
  const rem = total % keys.length;
  // randomize which folders get the +1 each shuffle
  const order = shuffle(keys, rng);
  const counts: Record<string, number> = {};
  order.forEach((k, i) => { counts[k] = base + (i < rem ? 1 : 0); });

  // pick per folder
  const picked: Record<string, Note[]> = {};
  for (const k of keys) {
    const pool = shuffle(byFolder[k], rng);
    picked[k] = pool.slice(0, counts[k]);
  }
  // interleave so the feed feels mixed
  const out: Note[] = [];
  let cursor = 0;
  while (out.length < total) {
    for (const k of order) {
      if (picked[k][cursor]) out.push(picked[k][cursor]);
      if (out.length >= total) break;
    }
    cursor++;
    if (cursor > total) break;
  }
  return out.slice(0, total);
}

/** Pick `n` distinct random items. */
function pickN<T>(arr: T[], n: number, rng: () => number): T[] {
  return shuffle(arr, rng).slice(0, n);
}

function makeRng(seed: number) {
  // Mulberry32
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = t;
    r = Math.imul(r ^ (r >>> 15), r | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [newlyAssigned, setNewlyAssigned] = useState<Record<string, string>>({});
  const [summaries, setSummaries] = useState<State["summaries"]>({});
  const [justAssigned, setJustAssigned] = useState<Ctx["justAssigned"]>(null);
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 1e9));

  // Pick a stable-per-session set of 2-3 notes to flag as uncategorized.
  // (Pinned for the session so the user can find the same golden dots
  // when navigating Home → detail → back.)
  const uncategorizedIds = useMemo(() => {
    const rng = makeRng(0xA17F0); // deterministic across reloads for repeatable demo
    const pool = SEED_NOTES.slice();
    const picks = pickN(pool, UNCATEGORIZED_TARGET, rng);
    return new Set(picks.map((n) => n.id));
  }, []);

  const folders = useMemo<EnrichedFolder[]>(() => {
    return SEED_FOLDERS.map((f) => {
      const inFolder = SEED_NOTES.filter(
        (n) => n.folderId === f.id && !uncategorizedIds.has(n.id),
      );
      const lastUpdated = inFolder.map((n) => n.date).sort().reverse()[0] ?? null;
      return { ...f, noteCount: inFolder.length, lastUpdated };
    });
  }, [uncategorizedIds]);

  // Build a Home feed sample of 10 with balanced topics. Reshuffles
  // when `seed` changes. We always *include* the uncategorized notes
  // first so the golden-dot CTA is visible, then balance the rest.
  const homeFeed = useMemo<Note[]>(() => {
    const rng = makeRng(seed);
    const uncatNotes = SEED_NOTES.filter((n) => uncategorizedIds.has(n.id));
    const categorizedPool = SEED_NOTES.filter((n) => !uncategorizedIds.has(n.id));
    const remaining = Math.max(0, 10 - uncatNotes.length);
    const sampled = sampleBalanced(categorizedPool, remaining, rng);
    // Place uncategorized cards at semi-random positions in the first 6 cards
    const merged = sampled.slice();
    uncatNotes.forEach((u, i) => {
      const pos = Math.min(merged.length, Math.floor(rng() * 4) + i); // 0..4 ish
      merged.splice(pos, 0, u);
    });
    return merged.slice(0, 10);
  }, [seed, uncategorizedIds]);

  const reshuffleHome = useCallback(() => {
    setSeed(Math.floor(Math.random() * 1e9));
  }, []);

  const assignNote = useCallback((noteId: string, folderId: string) => {
    setNewlyAssigned((prev) => ({ ...prev, [noteId]: folderId }));
    setJustAssigned({ folderId, noteId, ts: Date.now() });
  }, []);

  const consumeJustAssigned = useCallback(
    (folderId: string) => {
      if (
        justAssigned &&
        justAssigned.folderId === folderId &&
        Date.now() - justAssigned.ts < 60_000
      ) {
        const out = { noteId: justAssigned.noteId };
        setJustAssigned(null);
        return out;
      }
      return null;
    },
    [justAssigned],
  );

  const unassignNote = useCallback((noteId: string) => {
    setNewlyAssigned((prev) => {
      const next = { ...prev };
      delete next[noteId];
      return next;
    });
  }, []);

  const setSummary = useCallback(
    (folderId: string, text: string, loading: boolean) =>
      setSummaries((prev) => ({ ...prev, [folderId]: { text, loading } })),
    [],
  );

  /** What folder is the note effectively in right now?  Honors the
   *  demo's "freshly assigned" overlay; for notes flagged as
   *  uncategorized, returns null until the user assigns them. */
  const effectiveFolderId = useCallback(
    (note: Note): string | null => {
      if (newlyAssigned[note.id]) return newlyAssigned[note.id];
      if (uncategorizedIds.has(note.id)) return null;
      return note.folderId;
    },
    [newlyAssigned, uncategorizedIds],
  );

  const notesForFolder = useCallback(
    (folderId: string): Note[] => {
      // pre-existing notes minus uncategorized-flagged ones
      const base = SEED_NOTES.filter(
        (n) => n.folderId === folderId && !uncategorizedIds.has(n.id),
      );
      // newly assigned ones that landed here
      const extras = SEED_NOTES.filter(
        (n) => uncategorizedIds.has(n.id) && newlyAssigned[n.id] === folderId,
      );
      return [...extras, ...base];
    },
    [newlyAssigned, uncategorizedIds],
  );

  const value: Ctx = useMemo(
    () => ({
      folders,
      pool: SEED_NOTES,
      uncategorizedIds,
      newlyAssigned,
      homeFeed,
      summaries,
      reshuffleHome,
      assignNote,
      unassignNote,
      setSummary,
      notesForFolder,
      effectiveFolderId,
      justAssigned,
      consumeJustAssigned,
    }),
    [
      folders,
      uncategorizedIds,
      newlyAssigned,
      homeFeed,
      summaries,
      reshuffleHome,
      assignNote,
      unassignNote,
      setSummary,
      notesForFolder,
      effectiveFolderId,
      justAssigned,
      consumeJustAssigned,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppContext);
  if (!c) throw new Error("useApp must be inside AppProvider");
  return c;
}

export function useFolderCount(folderId: string): number {
  const { notesForFolder } = useApp();
  return useMemo(() => notesForFolder(folderId).length, [notesForFolder, folderId]);
}

/** Notes currently flagged as uncategorized (i.e. not yet assigned by the user). */
export function useUncategorized(): Note[] {
  const { pool, uncategorizedIds, newlyAssigned } = useApp();
  return useMemo(
    () => pool.filter((n) => uncategorizedIds.has(n.id) && !newlyAssigned[n.id]),
    [pool, uncategorizedIds, newlyAssigned],
  );
}

// Silence unused import warning when this file is rebuilt with only some
// hooks needed.
export { useEffect };

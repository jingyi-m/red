import type { Express } from "express";
import type { Server } from "node:http";
import { FOLDERS, NOTES, UNCATEGORIZED_NOTES } from "../shared/data";

// v4: Frontend now does all AI summaries client-side from a static
// hand-written corpus (see client/src/lib/summaries.ts).
// Server-side OpenAI/Anthropic calls were removed — the demo is fully
// deployable to any static-friendly host without API keys.
//
// We still keep these endpoints around so any stale frontend caches
// hitting them get a clean 200 instead of a crash.

export async function registerRoutes(_httpServer: Server, app: Express): Promise<Server> {
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/folders", (_req, res) => {
    res.json(FOLDERS);
  });

  app.get("/api/folders/:id", (req, res) => {
    const folder = FOLDERS.find((f) => f.id === req.params.id);
    if (!folder) return res.status(404).json({ message: "not found" });
    res.json(folder);
  });

  app.get("/api/notes", (_req, res) => {
    res.json({ categorized: NOTES, uncategorized: UNCATEGORIZED_NOTES });
  });

  // No-op endpoints kept for backwards compatibility with older clients.
  app.post("/api/warmup", (_req, res) => res.json({ ok: true }));
  app.post("/api/categorize", (_req, res) =>
    res.status(410).json({ message: "categorization is now client-side" }),
  );
  app.post("/api/summarize", (_req, res) =>
    res.status(410).json({ message: "summarization is now client-side" }),
  );
  app.post("/api/summarize-once", (_req, res) =>
    res.status(410).json({ message: "summarization is now client-side" }),
  );
  app.get("/api/summarize-static/:id", (_req, res) =>
    res.status(410).json({ message: "summarization is now client-side" }),
  );

  return _httpServer;
}

import type { Express } from "express";
import type { Server } from "node:http";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import { FOLDERS, NOTES, UNCATEGORIZED_NOTES } from "../shared/data";

const openai = new OpenAI();
const anthropic = new Anthropic();

// v2: switch categorization to the faster nano model — categorization
// is a simple structured-JSON pick-one-of-three task, nano is 2–3×
// faster than mini and good enough.
const MODEL_CATEGORIZE = "gpt5_nano";
const MODEL_SUMMARIZE = "claude_haiku_4_5";

// Static fallback summaries — used as the third-tier safety net so the
// folder detail page can ALWAYS render an AI-summary block, even when
// both the streaming and non-stream API calls fail.
const STATIC_SUMMARIES: Record<string, string> = {
  aesthetic: `## 主题概述
这是一个关于「看待世界的眼光」的收藏夹。从侘寂的不完美、东方留白的意境，到极简主义的克制与色彩心理学的暖意，所有笔记都指向同一件事：美不是装饰，是一种态度。

## 核心观点
1. 看待事物的眼光本身就是风格
2. 留白比填满更有力量
3. 减法服务于剩下之物的表达
4. 不完美让物件获得灵魂
5. 色彩是替用户预设的情绪
6. 含蓄胜于直白，意境胜于符号

## 代表性笔记
- 《侘寂：在不完美里看见时间》— 侘寂是看世界的眼光，不是风格
- 《东方意境：留白、含蓄与未尽之意》— 没画什么比画了什么更重要
- 《极简主义不是少，而是只剩必要》— 让保留之物获得最大权重`,
  product: `## 主题概述
当 AI 重塑工作流，产品经理需要重新理解「用户雇佣产品做什么」。这个收藏夹聚焦 JTBD、PMF 与 AI 时代的产品形态，帮你在浪潮中保持清晰的判断。

## 核心观点
1. 用户不是买产品，是雇佣它完成任务
2. PMF 是「拽都拽不住」的牵引力
3. AI 让交互从「点击」回归「对话」
4. 工作流的颗粒度决定产品形态
5. 增长不是流量，是被需要的程度
6. 复杂功能可以被一句口述替代

## 代表性笔记
- 《JTBD：用户在雇佣你的产品做什么？》— 视角的根本性转换
- 《AI 时代的产品形态》— 从工具回到对话
- 《如何识别真正的 PMF 信号》— 区分热度与必然`,
  life: `## 主题概述
把日子过得有滋有味，从一杯精心冲煮的咖啡和一次没有目的的漫步开始。这个收藏夹关于仪式感、慢生活和那些让平凡时刻变得发光的小事。

## 核心观点
1. 仪式感是给重复的日子做记号
2. 慢不是落后，是允许感受发生
3. 断舍离的本质是给「真正喜欢」让位
4. 漫步是一种不被效率绑架的思考
5. 独处的质量决定共处的深度
6. 小动作的累积构成生活的纹理

## 代表性笔记
- 《精品咖啡：从豆子到一杯的仪式》— 慢出来的回甘
- 《城市漫步：在熟悉里找陌生》— 没有目的的发现
- 《断舍离：为喜欢的事腾出位置》— 减法是温柔的选择`,
};

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // ───── Seed data endpoints ─────
  app.get("/api/folders", (_req, res) => {
    const enriched = FOLDERS.map((f) => ({
      ...f,
      noteCount: NOTES.filter((n) => n.folderId === f.id).length,
      lastUpdated: NOTES.filter((n) => n.folderId === f.id)
        .map((n) => n.date)
        .sort()
        .reverse()[0] ?? null,
    }));
    res.json(enriched);
  });

  app.get("/api/folders/:id", (req, res) => {
    const folder = FOLDERS.find((f) => f.id === req.params.id);
    if (!folder) return res.status(404).json({ message: "folder not found" });
    const notes = NOTES.filter((n) => n.folderId === folder.id);
    res.json({ folder, notes });
  });

  app.get("/api/notes", (_req, res) => {
    res.json({ categorized: NOTES, uncategorized: UNCATEGORIZED_NOTES });
  });

  // ───── Warm-up: pre-pings the LLM proxy so the first real call
  // doesn't pay the cold-start tax. Returns immediately. ─────
  app.post("/api/warmup", async (_req, res) => {
    res.json({ ok: true });
    // fire-and-forget tiny categorize ping
    openai.responses
      .create({ model: MODEL_CATEGORIZE, input: "ping" })
      .catch(() => {});
  });

  // ───── LLM: categorize an uncategorized note ─────
  app.post("/api/categorize", async (req, res) => {
    const { noteId, utterance } = req.body as { noteId: string; utterance: string };
    const note = [...NOTES, ...UNCATEGORIZED_NOTES].find((n) => n.id === noteId);
    if (!note) return res.status(404).json({ message: "note not found" });

    // Ultra-short prompt: nano model + minimal tokens = fastest path.
    const prompt = `把笔记归到一个收藏夹。

收藏夹：
aesthetic=审美积累(美学/视觉/侘寂/极简/色彩/设计)
product=产品思考(产品/PMF/JTBD/AI/工具/工作流)
life=生活灵感(咖啡/漫步/仪式感/断舍离/独处/慢生活)

笔记标题：${note.title}
关键词：${note.summary.join("；")}
用户说：${utterance || "无"}

返回 JSON：{"folder_id":"aesthetic|product|life","confidence":0.9,"reason":"短语"}`;

    // Build keyword-heuristic candidates upfront so they're always available
    // as a fallback and so we can enrich the model's single pick into Top-3.
    const lower = (note.title + " " + note.summary.join(" ") + " " + note.body + " " + (utterance ?? "")).toLowerCase();
    const score = (kw: string[]) => kw.reduce((s, k) => s + (lower.includes(k.toLowerCase()) ? 1 : 0), 0);
    const heuristic = [
      {
        folderId: "aesthetic",
        folderName: "审美积累",
        baseConf: 0.55 + 0.08 * score(["美", "色", "侘", "design", "极简", "意境", "传统色", "留白", "材质", "视觉"]),
        reason: "涉及视觉、美学、色彩或留白",
        keywords: ["美学", "视觉"],
      },
      {
        folderId: "product",
        folderName: "产品思考",
        baseConf: 0.5 + 0.08 * score(["产品", "ai", "用户", "pmf", "工作流", "工具", "jtbd"]),
        reason: "涉及产品或工作流",
        keywords: ["产品", "AI"],
      },
      {
        folderId: "life",
        folderName: "生活灵感",
        baseConf: 0.45 + 0.08 * score(["生活", "咖啡", "散步", "漫步", "晨", "断舍离", "仪式", "独处"]),
        reason: "涉及生活方式",
        keywords: ["生活"],
      },
    ];

    function topThreeFrom(pickFolderId: string | null, pickConfidence: number, pickReason: string) {
      // Boost the picked folder; sort all three by confidence.
      const enriched = heuristic.map((h) => {
        if (h.folderId === pickFolderId) {
          return {
            folderId: h.folderId,
            folderName: h.folderName,
            confidence: Math.min(0.98, Math.max(pickConfidence, h.baseConf + 0.2)),
            reason: pickReason || h.reason,
            keywords: h.keywords,
          };
        }
        return {
          folderId: h.folderId,
          folderName: h.folderName,
          confidence: Math.min(0.85, h.baseConf),
          reason: h.reason,
          keywords: h.keywords,
        };
      });
      return enriched.sort((a, b) => b.confidence - a.confidence);
    }

    try {
      const response = await openai.responses.create({
        model: MODEL_CATEGORIZE,
        input: prompt,
      });
      // @ts-ignore
      const raw: string = (response as any).output_text ?? "";
      const jsonStart = raw.indexOf("{");
      const jsonEnd = raw.lastIndexOf("}");
      const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
      const folderId = parsed.folder_id ?? parsed.folderId;
      const confidence = typeof parsed.confidence === "number" ? parsed.confidence : 0.85;
      const reason = parsed.reason ?? "";
      res.json({ candidates: topThreeFrom(folderId, confidence, reason) });
    } catch (err: any) {
      console.error("categorize error", err);
      const sorted = topThreeFrom(null, 0, "");
      res.json({ candidates: sorted, fallback: true });
    }
  });

  // ───── LLM: non-streaming summary fallback ─────
  // Used as tier-2 when streaming fails on the client.
  app.post("/api/summarize-once", async (req, res) => {
    const { folderId, extraNote } = req.body as {
      folderId: string;
      extraNote?: { title: string; summary: string[]; body: string } | null;
    };
    const folder = FOLDERS.find((f) => f.id === folderId);
    if (!folder) return res.status(404).json({ message: "folder not found" });

    const folderNotes = NOTES.filter((n) => n.folderId === folderId);
    const allNotes = extraNote
      ? [...folderNotes, { title: extraNote.title, summary: extraNote.summary, body: extraNote.body, author: "新加入", platform: "新" }]
      : folderNotes;

    const noteBlock = allNotes
      .map(
        (n: any, i) =>
          `[笔记 ${i + 1}] ${n.title} — ${n.author}\n要点：${(n.summary as string[]).join("；")}\n摘录：${n.body.slice(0, 160)}`,
      )
      .join("\n\n");

    const prompt = buildSummaryPrompt(folder.name, folder.description, noteBlock);

    try {
      const msg = await anthropic.messages.create({
        model: MODEL_SUMMARIZE,
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }],
      });
      const text = msg.content
        .map((b: any) => (b.type === "text" ? b.text : ""))
        .join("");
      res.json({ text, source: "non-stream" });
    } catch (err: any) {
      console.error("summarize-once error", err);
      res.json({ text: STATIC_SUMMARIES[folderId] ?? "", source: "static" });
    }
  });

  // ───── LLM: static-only summary (tier 3 safety net) ─────
  app.get("/api/summarize-static/:id", (req, res) => {
    const text = STATIC_SUMMARIES[req.params.id];
    if (!text) return res.status(404).json({ message: "no static summary" });
    res.json({ text, source: "static" });
  });

  // ───── LLM: stream a folder summary ─────
  app.post("/api/summarize", async (req, res) => {
    const { folderId, extraNote } = req.body as {
      folderId: string;
      extraNote?: { title: string; summary: string[]; body: string } | null;
    };
    const folder = FOLDERS.find((f) => f.id === folderId);
    if (!folder) return res.status(404).end();

    const folderNotes = NOTES.filter((n) => n.folderId === folderId);
    const allNotes = extraNote
      ? [...folderNotes, { title: extraNote.title, summary: extraNote.summary, body: extraNote.body, author: "新加入", platform: "新" }]
      : folderNotes;

    const noteBlock = allNotes
      .map(
        (n: any, i) =>
          `[笔记 ${i + 1}] ${n.title} — ${n.author}\n要点：${(n.summary as string[]).join("；")}\n摘录：${n.body.slice(0, 160)}`,
      )
      .join("\n\n");

    const prompt = buildSummaryPrompt(folder.name, folder.description, noteBlock);

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("X-Accel-Buffering", "no");
    res.setHeader("Transfer-Encoding", "chunked");
    res.flushHeaders?.();
    res.write("\u200B");

    try {
      const stream = anthropic.messages.stream({
        model: MODEL_SUMMARIZE,
        max_tokens: 1200,
        messages: [{ role: "user", content: prompt }],
      });
      let chunkCount = 0;
      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          chunkCount++;
          res.write(event.delta.text);
          // @ts-ignore
          if (typeof (res as any).flush === "function") (res as any).flush();
        }
      }
      console.log("[summarize] chunks delivered", chunkCount);
      res.end();
    } catch (err: any) {
      console.error("summarize stream error", err);
      // The server still ends the stream; the client will detect the
      // truncated/empty body and fall back to /api/summarize-once.
      try { res.end(); } catch {}
    }
  });

  return httpServer;
}

function buildSummaryPrompt(folderName: string, folderDescription: string, noteBlock: string) {
  return `你是「集味」的整理助手。下面是一个收藏夹「${folderName}」（${folderDescription}）里所有的笔记。请生成结构化的整体总结。

${noteBlock}

严格按下面的 Markdown 结构输出，每个段落标题（## 主题概述 / ## 核心观点 / ## 代表性笔记）单独占一行，标题之后必须先换行再写正文。不要任何额外解释、不要在标题行后面接正文。

格式示例（严格遵守）：

## 主题概述
这里是 80-120 字的整体概述，语气温暖、有质感，像在和一个朋友讲述。

## 核心观点
1. 一句话观点
2. 一句话观点
3. 一句话观点
4. 一句话观点
5. 一句话观点

## 代表性笔记
- 《笔记标题》— 一句话推荐理由
- 《笔记标题》— 一句话推荐理由
- 《笔记标题》— 一句话推荐理由

核心观点 5 到 7 条，每条不超过 25 字。代表性笔记从上面笔记里选 3 条。`;
}

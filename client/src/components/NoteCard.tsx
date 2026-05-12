import type { Note } from "@shared/data";
import { avatarFor, likesFor, formatLikes } from "@shared/data";
import { Heart } from "lucide-react";
import { useState } from "react";

/**
 * Xiaohongshu-style waterfall card.
 *
 * Layout (top → bottom):
 *   1. cover image with optional small golden dot for "未归类"
 *   2. title (2-line clamp)
 *   3. footer row: avatar (20px) + author + like icon + like count
 *
 * The whole card is clickable; clicking opens the note detail sheet.
 * No collect button on the card; collection happens inside the detail sheet.
 */
export function NoteCard({
  note,
  uncategorized,
  onOpen,
  height = 200,
}: {
  note: Note;
  uncategorized?: boolean;
  onOpen?: (note: Note) => void;
  height?: number;
}) {
  // Per-card like UI state (purely visual)
  const baseLikes = likesFor(note.id, note.likes);
  const [liked, setLiked] = useState(false);
  const [popping, setPopping] = useState(false);
  const displayLikes = baseLikes + (liked ? 1 : 0);

  return (
    <article
      className="group relative rounded-[12px] bg-white overflow-hidden break-inside-avoid mb-2.5 cursor-pointer transition-transform active:scale-[0.99]"
      onClick={() => onOpen?.(note)}
      data-testid={`card-note-${note.id}`}
    >
      <div className="relative w-full overflow-hidden rounded-[12px]" style={{ height }}>
        <img
          src={note.cover}
          alt={note.title}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        {uncategorized && (
          <span
            className="absolute top-2 right-2 w-2 h-2 rounded-full"
            style={{
              backgroundColor: "#F5C24A",
              boxShadow: "0 0 0 2px rgba(255,255,255,0.95)",
            }}
            aria-label="未归类"
          />
        )}
      </div>
      <div className="pt-2 pb-3 px-1">
        <h3 className="text-[14px] leading-snug text-[#222] font-normal line-clamp-2">
          {note.title}
        </h3>
        <div className="mt-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <img
              src={avatarFor(note.author, note.avatar)}
              alt=""
              className="w-[18px] h-[18px] rounded-full object-cover flex-shrink-0 bg-[#F5F5F5]"
            />
            <span className="text-[12px] text-[#999] truncate">{note.author}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLiked((v) => !v);
              setPopping(true);
              setTimeout(() => setPopping(false), 400);
            }}
            className="inline-flex items-center gap-1 shrink-0 -mr-0.5"
            aria-label="点赞"
            data-testid={`button-like-${note.id}`}
          >
            <Heart
              className={"w-[16px] h-[16px] " + (popping ? "heart-pop" : "")}
              color={liked ? "#FF2442" : "#999"}
              fill={liked ? "#FF2442" : "none"}
              strokeWidth={2}
            />
            <span
              className={
                "text-[12px] tabular-nums " + (liked ? "text-[#FF2442]" : "text-[#999]")
              }
            >
              {formatLikes(displayLikes)}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}

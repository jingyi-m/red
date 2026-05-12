import { Link } from "wouter";
import { useApp, useFolderCount } from "@/lib/store";
import { XhsTabBar } from "@/components/XhsTabBar";
import { ChevronLeft, MoreHorizontal, Settings, QrCode } from "lucide-react";
import { useState } from "react";
import type { Folder, Note } from "@shared/data";
import { USER_PROFILE } from "@shared/data";

function fmtNum(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, "") + "w";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "k";
  return String(n);
}

type Tab = "notes" | "collected" | "liked";

/**
 * "我" — Xiaohongshu-style personal page.
 * Shows a profile header, then a tab strip; default tab is "收藏",
 * which renders the 3 jiwei collection folders as 9-grid preview cards.
 */
export default function Folders() {
  const { folders, notesForFolder } = useApp();
  const [tab, setTab] = useState<Tab>("collected");

  return (
    <div className="min-h-screen bg-white relative max-w-[480px] mx-auto pb-[80px]">
      {/* Top status + nav (compact) */}
      <header className="sticky top-0 z-30 bg-white">
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <Link href="/" className="w-8 h-8 -ml-1 flex items-center justify-center" data-testid="link-back-home">
            <ChevronLeft className="w-6 h-6 text-[#222]" strokeWidth={2.5} />
          </Link>
          <div className="text-[15px] font-semibold text-[#222]">我</div>
          <div className="flex items-center gap-3 text-[#222]">
            <QrCode className="w-5 h-5" strokeWidth={2} />
            <MoreHorizontal className="w-5 h-5" strokeWidth={2} />
          </div>
        </div>
      </header>

      {/* Profile */}
      <section className="px-4 pt-3">
        <div className="flex items-center gap-3">
          <img
            src={USER_PROFILE.avatar}
            className="w-[68px] h-[68px] rounded-full object-cover bg-[#F5F5F5]"
            alt=""
            data-testid="profile-avatar"
          />
          <div className="min-w-0 flex-1">
            <div className="text-[18px] font-bold text-[#222] leading-tight" data-testid="profile-nickname">
              {USER_PROFILE.nickname}
            </div>
            <div className="text-[12px] text-[#999] mt-0.5">小红书号: 23847 · IP 属地: 上海</div>
          </div>
          <button
            type="button"
            className="px-4 py-1.5 rounded-full bg-[#F5F5F5] text-[12px] text-[#222] font-medium inline-flex items-center gap-1"
          >
            <Settings className="w-3.5 h-3.5" />
            编辑
          </button>
        </div>
        <p className="mt-3 text-[13px] text-[#444] leading-relaxed" data-testid="profile-bio">
          {USER_PROFILE.bio}
        </p>

        {/* Stats */}
        <div className="mt-4 flex items-center gap-6 text-[#222]" data-testid="profile-stats">
          <Stat label="关注" value={fmtNum(USER_PROFILE.following)} />
          <Stat label="粉丝" value={fmtNum(USER_PROFILE.followers)} />
          <Stat label="获赞与收藏" value={fmtNum(USER_PROFILE.likes)} />
        </div>
      </section>

      {/* Tabs */}
      <div className="mt-4 sticky top-[44px] z-20 bg-white">
        <div className="flex items-center justify-around border-b border-[#F0F0F0]">
          <ProfileTab label="笔记" active={tab === "notes"} onClick={() => setTab("notes")} />
          <ProfileTab label="收藏" active={tab === "collected"} onClick={() => setTab("collected")} />
          <ProfileTab label="赞过" active={tab === "liked"} onClick={() => setTab("liked")} />
        </div>
      </div>

      <main className="px-3 pt-3">
        {tab === "collected" && (
          <div className="grid grid-cols-2 gap-3">
            {folders.map((f) => (
              <FolderTile key={f.id} folder={f} notes={notesForFolder(f.id)} />
            ))}
          </div>
        )}

        {tab === "notes" && (
          <div className="text-center py-16 text-[13px] text-[#999]">
            还没有发布的笔记
          </div>
        )}

        {tab === "liked" && (
          <div className="text-center py-16 text-[13px] text-[#999]">
            点过赞的内容会显示在这里
          </div>
        )}
      </main>

      <XhsTabBar active="me" />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-start">
      <span className="text-[16px] font-bold tabular-nums text-[#222]">{value}</span>
      <span className="text-[11px] text-[#999] mt-0.5">{label}</span>
    </div>
  );
}

function ProfileTab({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex-1 py-3 select-none"
      data-testid={`profile-tab-${label}`}
    >
      <span className={"text-[14px] " + (active ? "text-[#222] font-bold" : "text-[#999]")}>
        {label}
      </span>
      <span
        className={
          "absolute left-1/2 -translate-x-1/2 bottom-0 h-[3px] w-[20px] rounded-full transition-all " +
          (active ? "bg-[#FF2442]" : "bg-transparent")
        }
      />
    </button>
  );
}

function FolderTile({ folder, notes }: { folder: Folder; notes: Note[] }) {
  const count = useFolderCount(folder.id);
  // pick up to 4 covers for the mosaic
  const covers = notes.slice(0, 4).map((n) => n.cover);
  // pad if too few (use folder cover fallback)
  while (covers.length < 4) covers.push(folder.cover);

  return (
    <Link
      href={`/folder/${folder.id}`}
      className="block rounded-[12px] overflow-hidden bg-white"
      data-testid={`folder-tile-${folder.id}`}
    >
      {/* 2x2 mosaic */}
      <div className="grid grid-cols-2 gap-[2px] bg-[#F5F5F5] aspect-square overflow-hidden rounded-[12px]">
        {covers.slice(0, 4).map((src, i) => (
          <div key={i} className="overflow-hidden">
            <img src={src} alt="" className="w-full h-full object-cover" />
          </div>
        ))}
      </div>
      <div className="pt-2 px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[15px]">{folder.emoji}</span>
          <span className="text-[14px] font-medium text-[#222] truncate">{folder.name}</span>
        </div>
        <div className="text-[12px] text-[#999] mt-0.5">{count} 篇笔记</div>
      </div>
    </Link>
  );
}

import { Search, Bell, Signal, Wifi, BatteryMedium } from "lucide-react";

type Tab = "discover" | "follow" | "nearby";

/**
 * Xiaohongshu-style top region.
 *
 * Stack from top to bottom:
 *   1. iPhone-like status bar (time + signal + wifi + battery)
 *   2. "小红书 × 集味" brand row
 *   3. Three tabs: 发现 / 关注 / 附近 (with red underline under active)
 */
export function XhsTopBar({
  activeTab = "discover",
  onTabChange,
}: {
  activeTab?: Tab;
  onTabChange?: (tab: Tab) => void;
}) {
  return (
    <header className="sticky top-0 z-30 bg-white">
      {/* Status bar — iPhone-style mock */}
      <div className="flex items-center justify-between px-5 pt-2 pb-1 text-[12px] font-semibold tabular-nums text-[#222]">
        <span>9:41</span>
        <div className="flex items-center gap-1.5 text-[#222]">
          <Signal className="w-3.5 h-3.5" strokeWidth={2.5} />
          <Wifi className="w-3.5 h-3.5" strokeWidth={2.5} />
          <BatteryMedium className="w-4 h-4" strokeWidth={2.2} />
        </div>
      </div>

      {/* Brand row */}
      <div className="flex items-center justify-between px-4 pt-1 pb-2">
        <div className="flex items-center gap-2">
          {/* '小红书' word-mark (red, slightly italic for handwriting feel) */}
          <span
            className="text-[20px] font-bold tracking-tight"
            style={{
              color: "#FF2442",
              fontStyle: "italic",
              fontFamily: "'Noto Sans SC', sans-serif",
              letterSpacing: "-0.02em",
            }}
          >
            小红书
          </span>
          <span className="text-[#CCC] text-[15px] font-light">×</span>
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FFF1F3] text-[#FF2442] text-[10px] font-medium">
            集味 <span className="text-[8px] opacity-70">Beta</span>
          </span>
        </div>
        <div className="flex items-center gap-3 text-[#222]">
          <Search className="w-5 h-5" strokeWidth={2} />
          <Bell className="w-5 h-5" strokeWidth={2} />
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex items-center justify-center gap-7 pt-1 pb-2">
        <TabBtn label="关注" active={activeTab === "follow"} onClick={() => onTabChange?.("follow")} />
        <TabBtn label="发现" active={activeTab === "discover"} onClick={() => onTabChange?.("discover")} />
        <TabBtn label="附近" active={activeTab === "nearby"} onClick={() => onTabChange?.("nearby")} />
      </nav>
      <div className="h-px bg-[#F0F0F0]" />
    </header>
  );
}

function TabBtn({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative inline-flex flex-col items-center px-1 pb-1 select-none"
      data-testid={`tab-${label}`}
    >
      <span
        className={
          "text-[16px] transition " +
          (active ? "text-[#222] font-bold" : "text-[#999] font-medium")
        }
      >
        {label}
      </span>
      <span
        className={
          "mt-1 h-[3px] w-[18px] rounded-full transition-all " +
          (active ? "bg-[#FF2442]" : "bg-transparent")
        }
      />
    </button>
  );
}

import { Link } from "wouter";
import { Home, ShoppingBag, Plus, MessageCircle, User } from "lucide-react";

type ActiveKey = "home" | "shop" | "post" | "msg" | "me";

/**
 * Sticky bottom tab bar — Xiaohongshu-style 5-icon layout.
 * Middle "+" is the prominent red round button.
 * Only the "我" tab is wired to navigate (to /folders).
 */
export function XhsTabBar({ active = "home" }: { active?: ActiveKey }) {
  return (
    <nav
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40 bg-white border-t border-[#F0F0F0]"
      style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px))" }}
      data-testid="bottom-tab-bar"
    >
      <div className="flex items-end justify-around px-2 pt-1.5 pb-2">
        <TabItem label="首页" Icon={Home} active={active === "home"} />
        <TabItem label="购物" Icon={ShoppingBag} active={active === "shop"} />
        <PlusButton />
        <TabItem label="消息" Icon={MessageCircle} active={active === "msg"} />
        <TabItem label="我" Icon={User} active={active === "me"} href="/folders" />
      </div>
    </nav>
  );
}

function TabItem({
  label,
  Icon,
  active,
  href,
}: {
  label: string;
  Icon: any;
  active?: boolean;
  href?: string;
}) {
  const content = (
    <div className="flex flex-col items-center w-12 select-none">
      <div className="relative">
        <Icon
          className="w-[22px] h-[22px]"
          strokeWidth={active ? 2.5 : 2}
          color={active ? "#222" : "#999"}
        />
        {active && (
          <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#FF2442]" />
        )}
      </div>
      <span
        className={
          "text-[10px] mt-0.5 leading-none " +
          (active ? "text-[#222] font-medium" : "text-[#999]")
        }
      >
        {label}
      </span>
    </div>
  );
  if (href) {
    return (
      <Link href={href} data-testid={`bottom-tab-${label}`}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" data-testid={`bottom-tab-${label}`}>
      {content}
    </button>
  );
}

function PlusButton() {
  return (
    <button
      type="button"
      className="-mt-3 flex items-center justify-center"
      aria-label="发布"
      data-testid="bottom-tab-plus"
    >
      <div
        className="w-11 h-7 rounded-[10px] flex items-center justify-center shadow-[0_3px_8px_rgba(255,36,66,0.35)]"
        style={{
          background:
            "linear-gradient(180deg, #FF2442 0%, #FF2442 50%, #FFC840 50%, #FFC840 75%, #2BD3FF 75%, #2BD3FF 100%)",
        }}
      >
        <Plus className="w-5 h-5 text-white" strokeWidth={3} />
      </div>
    </button>
  );
}

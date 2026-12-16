import { ClipboardCheck, FlaskConical, LayoutDashboard, LogOut, RefreshCw } from "lucide-react";
import { PRODUCT_CATEGORIES } from "./data";
import CategoryIcon from "./CategoryIcon";
import { Tab } from "./TopBar";
import { Tip } from "./ui";

const SHORT_LABEL: Record<string, string> = {
  "Air Conditioner": "AC",
  Refrigerator: "Ref",
  "Washing Machine": "Washer",
  Microwave: "MWO",
  "Water Purifier": "WP",
  "Ceiling Fan": "Fan",
};

function NavItem({
  label,
  tip,
  icon,
  active,
  onClick,
}: {
  label: string;
  tip: string;
  icon: React.ReactNode;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <Tip
      as="button"
      tip={tip}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex w-full flex-col items-center gap-1 rounded-lg px-1 py-2 text-[0.6875rem] font-medium leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300/60 ${
        active ? "bg-blue-600 text-white shadow-[0_4px_12px_rgba(37,99,235,0.35)]" : "text-blue-100/75 hover:bg-white/10 hover:text-white"
      }`}
    >
      <span className="[&>svg]:h-5 [&>svg]:w-5">{icon}</span>
      {label}
    </Tip>
  );
}

// Dark navigation rail: the two overview pages, then one shortcut per product line.
export default function Sidebar({
  tab,
  category,
  onTab,
  onCategory,
  onRefresh,
  onSignOut,
}: {
  tab: Tab;
  category: string | null;
  onTab: (t: Tab) => void;
  onCategory: (c: string) => void;
  onRefresh?: () => void;
  onSignOut?: () => void;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[5.25rem] shrink-0 flex-col bg-[#0c1a45] px-2 py-3 md:flex">
      <div className="mb-3 flex flex-col items-center gap-1 text-white">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700">
          <FlaskConical className="h-5 w-5" />
        </span>
        <span className="text-[0.6875rem] font-bold tracking-wide">RTMS</span>
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        <NavItem
          label="Dashboard"
          tip="Lifecycle status of every test plan"
          icon={<LayoutDashboard />}
          active={!category && tab === "status"}
          onClick={() => onTab("status")}
        />
        <NavItem
          label="Approvals"
          tip="Sign-off waits and rejections"
          icon={<ClipboardCheck />}
          active={!category && tab === "timeline"}
          onClick={() => onTab("timeline")}
        />
        <div className="mx-2 my-2 border-t border-white/10" />
        {PRODUCT_CATEGORIES.map((c) => (
          <NavItem
            key={c}
            label={SHORT_LABEL[c] ?? c}
            tip={`Open ${c}`}
            icon={<CategoryIcon category={c} />}
            active={category === c}
            onClick={() => onCategory(c)}
          />
        ))}
      </nav>

      {(onRefresh || onSignOut) && (
        <div className="mt-2 flex flex-col gap-1 border-t border-white/10 pt-2">
          {onRefresh && <NavItem label="Reload" tip="Reload from IOsense" icon={<RefreshCw />} onClick={onRefresh} />}
          {onSignOut && <NavItem label="Sign out" tip="Sign out of IOsense" icon={<LogOut />} onClick={onSignOut} />}
        </div>
      )}
    </aside>
  );
}

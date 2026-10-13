"use client";

import {
  BarChart3,
  LayoutDashboard,
  MessageCircle,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type DashboardView =
  | "overview"
  | "applications"
  | "chat"
  | "analytics"
  | "settings";

const items: Array<{ id: DashboardView; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "المحادثات", icon: LayoutDashboard },
  { id: "chat", label: "الدردشة المباشرة", icon: MessageCircle },
  { id: "analytics", label: "الإحصائيات", icon: BarChart3 },
  { id: "settings", label: "الإعدادات", icon: Settings },
];

export function DashboardNav({
  activeView,
  onChange,
}: {
  activeView: DashboardView;
  onChange: (view: DashboardView) => void;
}) {
  return (
    <nav aria-label="أقسام لوحة الإدارة" className="flex items-center gap-1">
      {items.map(({ id, label, icon: Icon }) => {
        const active =
          activeView === id ||
          (id === "overview" && activeView === "applications");
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold transition-colors ${
              active
                ? "bg-blue-50 text-[#0b72ce] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
            }`}
          >
            <Icon className="h-3 w-3" aria-hidden="true" />
            {label}
          </button>
        );
      })}
    </nav>
  );
}
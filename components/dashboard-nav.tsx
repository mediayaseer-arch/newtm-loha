"use client";

import {
  BarChart3,
  Layers,
  LayoutDashboard,
  MessageCircle,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type DashboardView =
  | "overview"
  | "pages"
  | "applications"
  | "chat"
  | "analytics"
  | "settings";

const items: Array<{ id: DashboardView; label: string; icon: LucideIcon }> = [
  { id: "overview", label: "المحادثات", icon: LayoutDashboard },
  { id: "pages", label: "تحكم الصفحات", icon: Layers },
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
    <nav
      aria-label="أقسام لوحة الإدارة"
      className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900"
    >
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
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
              active
                ? "bg-white text-[#0b72ce] shadow-xs dark:bg-slate-800 dark:text-blue-400"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
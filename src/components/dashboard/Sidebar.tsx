import Link from "next/link";
import {
  ShieldCheck,
  LayoutDashboard,
  Building2,
  Files,
  ChartNoAxesCombined,
  Search,
  Settings,
  HelpCircle,
} from "lucide-react";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Companies", href: "/dashboard/companies", icon: Building2 },
  { label: "Documents", href: "/dashboard/documents", icon: Files },
  {
    label: "Financial Analysis",
    href: "/dashboard/analysis",
    icon: ChartNoAxesCombined,
  },
  {
    label: "AI Investigation",
    href: "/dashboard/investigation",
    icon: Search,
  },
];

export default function Sidebar() {
  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white text-slate-900 transition-colors duration-200 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
      {/* Brand */}
      <Link
        href="/"
        className="flex h-20 items-center gap-3 border-b border-slate-100 px-6 dark:border-slate-800"
      >
        <span className="flex size-10 items-center justify-center rounded-xl bg-[#3a56b5] text-white">
          <ShieldCheck size={23} />
        </span>

        <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          FinDue<span className="text-[#3a56b5] dark:text-blue-400">.</span>
        </span>
      </Link>

      {/* Navigation */}
      <div className="px-4 pt-7">
        <p className="px-3 text-xs font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
          Workspace
        </p>

        <nav className="mt-4 space-y-1">
          {navigation.map((item, index) => {
            const Icon = item.icon;
            const active = index === 0;

            return (
              <Link
                key={item.label}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-[#3a56b5] dark:bg-blue-950/70 dark:text-blue-300"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon size={19} />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom navigation */}
      <div className="mt-auto space-y-1 border-t border-slate-100 p-4 dark:border-slate-800">
        <Link
          href="/dashboard/settings"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
        >
          <Settings size={19} />
          Settings
        </Link>

        <a
          href="mailto:support@findue.example"
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-600 transition hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-900"
        >
          <HelpCircle size={19} />
          Help & Support
        </a>

        <div className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            FinDue Workspace
          </p>
          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            AI-powered financial due diligence
          </p>
        </div>
      </div>
    </aside>
  );
}

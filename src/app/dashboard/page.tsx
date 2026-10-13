"use client";

import { useState } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import Topbar from "@/components/dashboard/Topbar";
import DashboardOverview from "@/components/dashboard/DashboardOverview";
import { X } from "lucide-react";

export default function DashboardPage() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 transition-colors duration-200 dark:bg-slate-950">
      {/* Desktop sidebar */}
      <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile sidebar */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/40"
          />

          <div className="absolute inset-y-0 left-0 w-64 bg-white shadow-xl dark:bg-slate-950">
            <button
              type="button"
              aria-label="Close menu"
              onClick={() => setMenuOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X size={20} />
            </button>
            <Sidebar />
          </div>
        </div>
      )}

      {/* Main dashboard */}
      <div className="min-h-screen transition-colors duration-200 lg:pl-64">
        <Topbar onMenuClick={() => setMenuOpen(true)} />

        <main className="min-h-[calc(100vh-5rem)] bg-slate-50 px-4 py-6 transition-colors duration-200 dark:bg-slate-950 sm:px-6 sm:py-8 lg:px-8">
          <DashboardOverview />
        </main>
      </div>
    </div>
  );
}

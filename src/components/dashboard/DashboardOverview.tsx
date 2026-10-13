"use client";

import { useEffect, useState } from "react";
import {
  Building2,
  Files,
  ShieldAlert,
  ChartNoAxesCombined,
  ArrowRight,
  Clock3,
  FileText,
  CircleCheck,
  AlertTriangle,
  Plus,
} from "lucide-react";
import Link from "next/link";
import StatCard from "@/components/dashboard/StatCard";
import { createClient } from "@/lib/supabase/client";

const activities = [
  {
    title: "Financial analysis completed",
    detail: "Sample activity",
    time: "Illustrative",
    icon: CircleCheck,
    color:
      "text-emerald-600 bg-emerald-50 dark:text-emerald-300 dark:bg-emerald-950",
  },
  {
    title: "Potential risk flagged",
    detail: "Sample activity",
    time: "Illustrative",
    icon: AlertTriangle,
    color: "text-amber-600 bg-amber-50 dark:text-amber-300 dark:bg-amber-950",
  },
  {
    title: "Financial report uploaded",
    detail: "Sample activity",
    time: "Illustrative",
    icon: FileText,
    color: "text-blue-700 bg-blue-50 dark:text-blue-300 dark:bg-blue-950",
  },
];

export default function DashboardOverview() {
  const [companyCount, setCompanyCount] = useState<number | null>(null);
  const [companyCountError, setCompanyCountError] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadCompanyCount() {
      try {
        const supabase = createClient();

        const { count, error } = await supabase
          .from("companies")
          .select("*", { count: "exact", head: true });

        if (!active) return;

        if (error) {
          console.error("Error loading company count:", error.message);
          setCompanyCountError(true);
          return;
        }

        setCompanyCount(count ?? 0);
      } catch (error) {
        if (!active) return;

        console.error("Unable to load company count:", error);
        setCompanyCountError(true);
      }
    }

    loadCompanyCount();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-8 text-slate-900 dark:text-slate-100">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-medium text-[#3a56b5] dark:text-blue-400">
            Your financial workspace
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Welcome back!
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400 sm:text-base">
            Here's an overview of your financial due-diligence workspace.
          </p>
        </div>

        <Link
          href="/dashboard/companies"
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2e4699] sm:self-auto"
        >
          <Plus size={18} />
          Add Company
        </Link>
      </section>

      {/* Statistic cards */}
      <section>
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Workspace Overview
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            A quick look at your analysis activity.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Companies"
            value={
              companyCountError
                ? "—"
                : companyCount === null
                  ? "..."
                  : String(companyCount)
            }
            description="Companies in workspace"
            icon={Building2}
            trend="Live database count"
            trendDirection="neutral"
            iconColor="text-blue-700"
            iconBackground="bg-blue-50"
          />

          <StatCard
            title="Documents"
            value="—"
            description="Financial files"
            icon={Files}
            trend="Not connected yet"
            trendDirection="neutral"
            iconColor="text-violet-700"
            iconBackground="bg-violet-50"
          />

          <StatCard
            title="Risk Findings"
            value="—"
            description="Require review"
            icon={ShieldAlert}
            trend="Not connected yet"
            trendDirection="neutral"
            iconColor="text-rose-700"
            iconBackground="bg-rose-50"
          />

          <StatCard
            title="Analyses"
            value="—"
            description="Analysis records"
            icon={ChartNoAxesCombined}
            trend="Not connected yet"
            trendDirection="neutral"
            iconColor="text-emerald-700"
            iconBackground="bg-emerald-50"
          />
        </div>
      </section>

      {/* Recent companies and activity */}
      <div className="grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        {/* Recent companies */}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-5 dark:border-slate-800 sm:px-6">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                Recent Companies
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Companies registered in your workspace
              </p>
            </div>

            <Link
              href="/dashboard/companies"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#3a56b5] hover:underline dark:text-blue-400"
            >
              View all <ArrowRight size={15} />
            </Link>
          </div>

          <div className="px-5 py-10 text-center sm:px-6">
            <Building2 size={32} className="mx-auto text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
              {companyCountError
                ? "Unable to load companies"
                : companyCount === null
                  ? "Loading companies..."
                  : companyCount === 0
                    ? "No companies added yet"
                    : `${companyCount} ${
                        companyCount === 1 ? "company" : "companies"
                      } in your workspace`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {companyCountError
                ? "Check your connection and browser console."
                : companyCount === 0
                  ? "Add your first company to get started."
                  : "Your company list will be available here as the next feature is connected."}
            </p>

            <Link
              href="/dashboard/companies"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#3a56b5] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2e4699]"
            >
              <Plus size={16} />
              Add Company
            </Link>
          </div>

          <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Company count is retrieved from Supabase.
            </p>
          </div>
        </section>

        {/* Recent activity */}
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm transition-colors duration-200 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-5 dark:border-slate-800">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100">
                Recent Activity
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Activity panel preview
              </p>
            </div>
            <Clock3 size={19} className="text-slate-400" />
          </div>

          <div className="space-y-5 p-5">
            {activities.map((activity) => {
              const Icon = activity.icon;

              return (
                <div key={activity.title} className="flex gap-3">
                  <div
                    className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${activity.color}`}
                  >
                    <Icon size={19} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {activity.title}
                    </p>
                    <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                      {activity.detail}
                    </p>
                    <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                      {activity.time}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
            <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">
              Real activity tracking will be connected in a later step.
            </p>
          </div>
        </section>
      </div>

      {/* Getting started */}
      <section className="flex flex-col gap-4 rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50 p-6 transition-colors duration-200 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white text-[#3a56b5] shadow-sm dark:bg-slate-800 dark:text-blue-300">
            <Files size={23} />
          </div>

          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100">
              Ready to analyze a new company?
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Start by creating a company record. Document uploads and financial
              analysis will be connected in upcoming development steps.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/companies"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2e4699]"
        >
          Add a Company <ArrowRight size={17} />
        </Link>
      </section>
    </div>
  );
}

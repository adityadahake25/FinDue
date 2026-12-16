"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  FileText,
  LoaderCircle,
  Pencil,
  ShieldCheck,
  TrendingUp,
  ArrowUpRight,
  ChartNoAxesCombined,
  ChartColumnIncreasing,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
  industry: string | null;
  description: string | null;
  created_at: string;
};

export default function CompanyDetailsPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;

  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadCompany() {
      setLoading(true);
      setError("");

      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          setError("Please sign in to view company details.");
          return;
        }

        const { data, error: queryError } = await supabase
          .from("companies")
          .select("id, name, industry, description, created_at")
          .eq("id", companyId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (queryError) throw queryError;

        if (!data) {
          setError(
            "Company not found, or you do not have permission to view it.",
          );
          return;
        }

        setCompany(data as Company);
      } catch (err) {
        console.error("Error loading company:", err);
        setError("Unable to load company details. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    if (companyId) {
      void loadCompany();
    }
  }, [companyId]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
        <LoaderCircle size={22} className="animate-spin" />
        Loading company details...
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 text-slate-900 dark:text-slate-100">
        <Link
          href="/dashboard/companies"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-600 dark:text-slate-400"
        >
          <ArrowLeft size={16} />
          Back to Companies
        </Link>

        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
        >
          {error || "Company details are unavailable."}
        </div>
      </div>
    );
  }

  const addedDate = new Date(company.created_at).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const features = [
    {
      title: "Financial Records",
      description:
        "Organize revenue, expenses, assets, liabilities, and yearly financial data.",
      icon: TrendingUp,
      href: `/dashboard/companies/${companyId}/financial-records`,
      status: "Manage financial records",
    },
    {
      title: "Financial Analysis",
      description:
        "Visualize financial performance, revenue trends, profitability, cash flow, and year-over-year growth.",
      icon: ChartColumnIncreasing,
      href: `/dashboard/companies/${companyId}/financial-analysis`,
      status: "View financial analysis",
    },
    {
      title: "Financial Ratios",
      description:
        "Analyse liquidity, debt, profitability, and asset efficiency using calculated financial ratios.",
      icon: ChartNoAxesCombined,
      href: `/dashboard/companies/${companyId}/financial-ratios`,
      status: "View financial ratios",
    },
    {
      title: "Documents",
      description:
        "Upload and manage the company's financial statements and supporting files.",
      icon: FileText,
      href: `/dashboard/companies/${companyId}/documents`,
      status: "Upload and view documents",
    },
    {
      title: "Risk Assessment",
      description: "Review financial risk indicators and assessment results.",
      icon: ShieldCheck,
      href: `/dashboard/companies/${companyId}/risk-assessment`,
      status: "View risk assessment",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7 text-slate-900 dark:text-slate-100">
      <div>
        <Link
          href="/dashboard/companies"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#3a56b5] dark:text-slate-400 dark:hover:text-blue-400"
        >
          <ArrowLeft size={16} />
          Back to Companies
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
            <Building2 size={30} />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {company.name}
              </h1>

              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                Company saved
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {company.industry || "Industry not specified"}
            </p>

            {company.description && (
              <p className="mt-4 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-slate-600 dark:text-slate-300">
                {company.description}
              </p>
            )}

            <div className="mt-5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <CalendarDays size={15} />
              Added on {addedDate}
            </div>
          </div>

          <Link
            href="/dashboard/companies"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <Pencil size={15} />
            Edit details
          </Link>
        </div>
      </section>

      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold">Financial due diligence</h2>

          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Your company's financial analysis workspace.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;

            return (
              <Link
                key={feature.title}
                href={feature.href}
                className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-[#3a56b5]/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3a56b5] dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-500/50"
              >
                <div className="flex items-center justify-between">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
                    <Icon size={21} />
                  </div>

                  <ArrowUpRight
                    size={19}
                    className="text-slate-400 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#3a56b5] dark:group-hover:text-blue-400"
                  />
                </div>

                <h3 className="mt-4 font-semibold transition group-hover:text-[#3a56b5] dark:group-hover:text-blue-400">
                  {feature.title}
                </h3>

                <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500 dark:text-slate-400">
                  {feature.description}
                </p>

                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="text-xs font-medium text-[#3a56b5] dark:text-blue-400">
                    {feature.status}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}

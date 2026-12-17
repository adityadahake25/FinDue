"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Activity,
  BarChart3,
  BriefcaseBusiness,
  LoaderCircle,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  LineChart,
  Line,
  AreaChart,
  Area,
  ReferenceLine,
} from "recharts";

/* -------------------------------------------------------
   FINANCIAL DASHBOARD THEME
------------------------------------------------------- */

const COLORS = {
  primary: "#596BCB",
  teal: "#2CA99A",
  amber: "#E5A94F",
  coral: "#E47E78",
  violet: "#9278C8",
  sky: "#65A5D7",
  grid: "#94A3B8",
  text: "#64748B",
};

const chartTooltipStyle = {
  backgroundColor: "#ffffff",
  border: "1px solid #e2e8f0",
  borderRadius: "12px",
  padding: "10px 14px",
  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.10)",
};

const axisStyle = {
  fontSize: 11,
  fill: "#64748B",
};

const gridStyle = {
  stroke: "#94A3B8",
  strokeDasharray: "4 5",
  opacity: 0.22,
};

/* -------------------------------------------------------
   TYPES
------------------------------------------------------- */

type FinancialRecord = {
  id: string;
  fiscal_year: number;
  currency: string;
  amount_unit: string;
  statement_scope: string;
  revenue: number | null;
  expenses: number | null;
  net_profit: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  total_debt: number | null;
  operating_cash_flow: number | null;
};

type Company = {
  id: string;
  name: string;
};

type ChartRecord = FinancialRecord;

type AIKeyFinding = {
  category: "strength" | "watch" | "neutral";
  title: string;
  explanation: string;
  fiscal_years: number[];
  metrics: string[];
};

type AIAreaToInvestigate = {
  title: string;
  explanation: string;
  fiscal_years: number[];
  metrics: string[];
};

type AIAnalysis = {
  executive_summary: string;
  key_findings: AIKeyFinding[];
  areas_to_investigate: AIAreaToInvestigate[];
  limitations: string[];
};

type AIAnalysisResponse = {
  success: boolean;
  message: string;
  company: {
    id: string;
    name: string;
  };
  reportingBasis: {
    currency: string;
    amount_unit: string;
    statement_scope: string;
  };
  metadata: {
    recordsAnalyzed: number;
    excludedIncompatibleRecords: number;
    fiscalYears: number[];
    generatedAt: string;
  };
  analysis: AIAnalysis;
};

/* -------------------------------------------------------
   HELPERS
------------------------------------------------------- */

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
}

function formatAmount(
  value: number | null,
  currency: string,
  unit: string,
): string {
  if (value === null) return "Unavailable";

  let formattedAmount: string;

  try {
    formattedAmount = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    formattedAmount = `${currency} ${value.toLocaleString("en-IN", {
      maximumFractionDigits: 0,
    })}`;
  }

  return unit === "rupees" ? formattedAmount : `${formattedAmount} ${unit}`;
}

function formatCompact(value: number, currency: string, unit: string): string {
  const compact = new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);

  return unit === "rupees"
    ? `${currency} ${compact}`
    : `${currency} ${compact} ${unit}`;
}

function calculateGrowth(
  current: number | null,
  previous: number | null,
): number | null {
  if (current === null || previous === null || previous === 0) {
    return null;
  }

  const result = ((current - previous) / Math.abs(previous)) * 100;

  return Number.isFinite(result) ? result : null;
}

function formatPercentage(value: number | null): string {
  if (value === null) return "Unavailable";

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}%`;
}

/* -------------------------------------------------------
   REUSABLE COMPONENTS
------------------------------------------------------- */

function SummaryCard({
  title,
  value,
  description,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  description: string;
  icon: typeof TrendingUp;
  accent: string;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
      <div
        className="absolute left-0 top-0 h-1 w-full opacity-90"
        style={{ backgroundColor: accent }}
      />

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>

          <p className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {value}
          </p>
        </div>

        <div
          className="flex size-11 shrink-0 items-center justify-center rounded-xl"
          style={{
            backgroundColor: `${accent}18`,
            color: accent,
          }}
        >
          <Icon size={21} />
        </div>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}

function ChartCard({
  title,
  description,
  tag,
  children,
}: {
  title: string;
  description: string;
  tag: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-5 sm:px-6">
        <div className="min-w-0">
          <h2 className="font-bold tracking-tight text-slate-900 dark:text-white">
            {title}
          </h2>

          <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">
            {description}
          </p>
        </div>

        <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          {tag}
        </span>
      </div>

      <div className="h-72 min-w-0 w-full px-2 pb-4 pt-3 sm:px-4">
        {children}
      </div>
    </section>
  );
}

/* -------------------------------------------------------
   PAGE
------------------------------------------------------- */

export default function FinancialAnalysisPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;

  const [company, setCompany] = useState<Company | null>(null);
  const [records, setRecords] = useState<ChartRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysisResponse | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in to view financial analysis.");
        return;
      }

      const { data: companyData, error: companyError } = await supabase
        .from("companies")
        .select("id, name")
        .eq("id", companyId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (companyError) throw companyError;

      if (!companyData) {
        setError("Company not found or you do not have access to it.");
        return;
      }

      setCompany(companyData as Company);

      const { data: recordsData, error: recordsError } = await supabase
        .from("financial_records")
        .select(
          "id, fiscal_year, currency, amount_unit, statement_scope, revenue, expenses, net_profit, total_assets, total_liabilities, total_debt, operating_cash_flow",
        )
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .order("fiscal_year", { ascending: false });

      if (recordsError) throw recordsError;

      const normalizedRecords: ChartRecord[] = (recordsData ?? []).map(
        (record) => ({
          id: record.id,
          fiscal_year: Number(record.fiscal_year),
          currency: record.currency || "INR",
          amount_unit: record.amount_unit || "rupees",
          statement_scope: record.statement_scope || "unknown",
          revenue: toNumber(record.revenue),
          expenses: toNumber(record.expenses),
          net_profit: toNumber(record.net_profit),
          total_assets: toNumber(record.total_assets),
          total_liabilities: toNumber(record.total_liabilities),
          total_debt: toNumber(record.total_debt),
          operating_cash_flow: toNumber(record.operating_cash_flow),
        }),
      );

      setRecords(normalizedRecords);
    } catch (err) {
      console.error("Error loading financial analysis:", err);
      setError("Unable to load financial analysis. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  const generateAIAnalysis = useCallback(async () => {
    setAiLoading(true);
    setAiError("");
    setAiAnalysis(null);

    try {
      const response = await fetch("/api/ai/analyze-financials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ companyId }),
      });

      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof result === "object" &&
          result !== null &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "Failed to generate AI financial analysis.";

        throw new Error(message);
      }

      if (
        typeof result !== "object" ||
        result === null ||
        !("success" in result) ||
        result.success !== true ||
        !("analysis" in result)
      ) {
        throw new Error("Invalid response received from the AI analysis API.");
      }

      setAiAnalysis(result as AIAnalysisResponse);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : "Something went wrong while generating AI analysis.",
      );
    } finally {
      setAiLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    if (companyId) {
      void loadData();
    }
  }, [companyId, loadData]);

  /* -------------------------------------------------------
     DATA PREPARATION
  ------------------------------------------------------- */

  const latestRecord = records[0] ?? null;

  const selectedCurrency = latestRecord?.currency || "INR";
  const selectedAmountUnit = latestRecord?.amount_unit || "rupees";
  const selectedStatementScope = latestRecord?.statement_scope || "unknown";

  // Only compare records with matching currency, amount unit, and scope.
  const compatibleRecords = records.filter(
    (record) =>
      record.currency === selectedCurrency &&
      record.amount_unit === selectedAmountUnit &&
      record.statement_scope === selectedStatementScope,
  );

  const chartRecords = [...compatibleRecords].sort(
    (a, b) => a.fiscal_year - b.fiscal_year,
  );

  const excludedRecords = records.length - compatibleRecords.length;

  const revenueChartData = chartRecords.map((record) => ({
    year: String(record.fiscal_year),
    revenue: record.revenue,
    expenses: record.expenses,
  }));

  const profitChartData = chartRecords.map((record) => ({
    year: String(record.fiscal_year),
    netProfit: record.net_profit,
  }));

  const marginChartData = chartRecords.map((record) => ({
    year: String(record.fiscal_year),
    margin:
      record.revenue !== null &&
      record.revenue !== 0 &&
      record.net_profit !== null
        ? (record.net_profit / record.revenue) * 100
        : null,
  }));

  const positionChartData = chartRecords.map((record) => ({
    year: String(record.fiscal_year),
    assets: record.total_assets,
    liabilities: record.total_liabilities,
    debt: record.total_debt,
  }));

  const cashFlowChartData = chartRecords.map((record) => ({
    year: String(record.fiscal_year),
    operatingCashFlow: record.operating_cash_flow,
  }));

  const growthChartData = chartRecords.map((record, index) => {
    const previous = chartRecords[index - 1];

    return {
      year: String(record.fiscal_year),
      revenueGrowth: previous
        ? calculateGrowth(record.revenue, previous.revenue)
        : null,
      profitGrowth: previous
        ? calculateGrowth(record.net_profit, previous.net_profit)
        : null,
    };
  });

  const latestMargin =
    latestRecord?.revenue !== null &&
    latestRecord?.revenue !== undefined &&
    latestRecord.revenue !== 0 &&
    latestRecord.net_profit !== null
      ? (latestRecord.net_profit / latestRecord.revenue) * 100
      : null;

  /* -------------------------------------------------------
     UI
  ------------------------------------------------------- */

  return (
    <div className="mx-auto max-w-7xl space-y-7 text-slate-900 dark:text-slate-100">
      {/* PAGE HEADER */}

      <div>
        <Link
          href={`/dashboard/companies/${companyId}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#596BCB] dark:text-slate-400 dark:hover:text-[#9BA8F0]"
        >
          <ArrowLeft size={16} />
          Back to Company
        </Link>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#596BCB]/10 text-[#596BCB]">
                <BarChart3 size={18} />
              </span>

              <span className="text-xs font-semibold uppercase tracking-widest text-[#596BCB] dark:text-[#9BA8F0]">
                Financial Intelligence
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Financial Analysis
            </h1>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {company
                ? `Performance insights and financial trends for ${company.name}`
                : "Understand financial performance through visual insights."}
            </p>
          </div>
        </div>
      </div>

      {/* ERROR */}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {/* LOADING */}

      {loading ? (
        <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <LoaderCircle size={22} className="animate-spin" />
          Loading financial analysis...
        </div>
      ) : !error && records.length === 0 ? (
        /* EMPTY STATE */

        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <BarChart3 className="mx-auto text-[#596BCB]" size={36} />

          <h2 className="mt-4 font-semibold">No financial records available</h2>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Add financial records to unlock financial charts and performance
            insights.
          </p>

          <Link
            href={`/dashboard/companies/${companyId}/financial-records`}
            className="mt-5 inline-flex rounded-xl bg-[#596BCB] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#4658B5]"
          >
            Go to Financial Records
          </Link>
        </section>
      ) : !error && latestRecord ? (
        <>
          {/* OVERVIEW BANNER */}

          <section className="relative overflow-hidden rounded-2xl border border-[#596BCB]/20 bg-gradient-to-r from-[#596BCB]/10 via-[#596BCB]/5 to-[#2CA99A]/10 p-5 dark:border-[#596BCB]/30 dark:from-[#596BCB]/20 dark:via-[#596BCB]/10 dark:to-[#2CA99A]/10 sm:p-6">
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  Financial overview
                </p>

                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Latest available fiscal year:{" "}
                  <span className="font-semibold">
                    {latestRecord.fiscal_year}
                  </span>
                </p>

                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                  Historical performance is displayed chronologically using{" "}
                  {selectedCurrency} · {selectedAmountUnit} ·{" "}
                  {selectedStatementScope} records.
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/70 bg-white/80 px-4 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80">
                <span className="size-2 rounded-full bg-[#2CA99A]" />
                <span className="text-sm font-bold text-slate-800 dark:text-white">
                  {selectedCurrency}
                </span>
              </div>
            </div>
          </section>

          {excludedRecords > 0 && (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300"
            >
              {excludedRecords} record(s) with a different currency, amount
              unit, or statement scope have been excluded from the charts to
              keep the comparisons consistent.
            </div>
          )}

          {/* AI FINANCIAL INSIGHTS */}

          <section className="overflow-hidden rounded-2xl border border-[#596BCB]/20 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-xl bg-[#596BCB]/10 text-[#596BCB] dark:text-[#A8B3F4]">
                  <Sparkles size={21} />
                </span>

                <div>
                  <h2 className="font-bold tracking-tight text-slate-900 dark:text-white">
                    AI Financial Analyst
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    AI-powered insights based on your saved financial records.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={generateAIAnalysis}
                disabled={aiLoading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#596BCB] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4658B5] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {aiLoading ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Sparkles size={16} />
                )}

                {aiLoading
                  ? "Analyzing..."
                  : aiAnalysis
                    ? "Regenerate Analysis"
                    : "Generate AI Insights"}
              </button>
            </div>

            <div className="p-5 sm:p-6">
              {!aiAnalysis && !aiLoading && !aiError && (
                <div className="py-5 text-center">
                  <Sparkles size={30} className="mx-auto text-[#596BCB]/60" />

                  <p className="mt-3 font-semibold text-slate-800 dark:text-slate-200">
                    Discover insights from your financial data
                  </p>

                  <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-500 dark:text-slate-400">
                    Generate an AI-powered financial overview, identify key
                    strengths, and discover areas that may require further
                    investigation.
                  </p>
                </div>
              )}

              {aiLoading && (
                <div className="flex flex-col items-center justify-center gap-3 py-8">
                  <LoaderCircle
                    size={30}
                    className="animate-spin text-[#596BCB]"
                  />

                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    Analyzing financial records with AI...
                  </p>

                  <p className="text-xs text-slate-400">
                    This may take a few moments.
                  </p>
                </div>
              )}

              {aiError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
                >
                  {aiError}
                </div>
              )}

              {aiAnalysis && (
                <div className="space-y-6">
                  {/* EXECUTIVE SUMMARY */}

                  <div className="rounded-xl border border-[#596BCB]/20 bg-[#596BCB]/5 p-4 dark:bg-[#596BCB]/10">
                    <div className="flex items-center gap-2">
                      <Sparkles
                        size={17}
                        className="text-[#596BCB] dark:text-[#A8B3F4]"
                      />
                      <h3 className="font-bold text-slate-900 dark:text-white">
                        Executive Summary
                      </h3>
                    </div>

                    <p className="mt-3 text-sm leading-7 text-slate-700 dark:text-slate-300">
                      {aiAnalysis.analysis.executive_summary}
                    </p>
                  </div>

                  {/* KEY FINDINGS */}

                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white">
                      Key Financial Findings
                    </h3>

                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Observations identified from the available financial
                      records.
                    </p>

                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {aiAnalysis.analysis.key_findings.map(
                        (finding, index) => {
                          const categoryStyle = {
                            strength:
                              "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300",
                            watch:
                              "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-300",
                            neutral:
                              "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                          }[finding.category];

                          return (
                            <div
                              key={`${finding.title}-${index}`}
                              className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                                  {finding.title}
                                </h4>

                                <span
                                  className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${categoryStyle}`}
                                >
                                  {finding.category}
                                </span>
                              </div>

                              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
                                {finding.explanation}
                              </p>

                              {finding.fiscal_years.length > 0 && (
                                <p className="mt-3 text-xs text-slate-400">
                                  Fiscal years:{" "}
                                  {finding.fiscal_years.join(", ")}
                                </p>
                              )}

                              {finding.metrics.length > 0 && (
                                <p className="mt-1 text-xs text-slate-400">
                                  Metrics:{" "}
                                  {finding.metrics
                                    .join(", ")
                                    .replaceAll("_", " ")}
                                </p>
                              )}
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>

                  {/* AREAS TO INVESTIGATE */}

                  {aiAnalysis.analysis.areas_to_investigate.length > 0 && (
                    <div>
                      <h3 className="font-bold text-slate-900 dark:text-white">
                        Areas to Investigate
                      </h3>

                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        Items that may benefit from additional review.
                      </p>

                      <div className="mt-4 space-y-3">
                        {aiAnalysis.analysis.areas_to_investigate.map(
                          (area, index) => (
                            <div
                              key={`${area.title}-${index}`}
                              className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-4 dark:border-amber-900/60 dark:bg-amber-950/20"
                            >
                              <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {area.title}
                              </h4>

                              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
                                {area.explanation}
                              </p>

                              {area.fiscal_years.length > 0 && (
                                <p className="mt-3 text-xs text-slate-400">
                                  Fiscal years: {area.fiscal_years.join(", ")}
                                </p>
                              )}

                              {area.metrics.length > 0 && (
                                <p className="mt-1 text-xs text-slate-400">
                                  Metrics:{" "}
                                  {area.metrics.join(", ").replaceAll("_", " ")}
                                </p>
                              )}
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  )}

                  {/* LIMITATIONS */}

                  {aiAnalysis.analysis.limitations.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Analysis Limitations
                      </h3>

                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-500 dark:text-slate-400">
                        {aiAnalysis.analysis.limitations.map(
                          (limitation, index) => (
                            <li key={index}>{limitation}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}

                  {/* REPORTING METADATA */}

                  <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-400 dark:border-slate-800">
                    <span>
                      Records analyzed: {aiAnalysis.metadata.recordsAnalyzed}
                    </span>

                    <span>
                      Reporting basis: {aiAnalysis.reportingBasis.currency} ·{" "}
                      {aiAnalysis.reportingBasis.amount_unit} ·{" "}
                      {aiAnalysis.reportingBasis.statement_scope}
                    </span>

                    <span>
                      Fiscal years: {aiAnalysis.metadata.fiscalYears.join(", ")}
                    </span>

                    <span>
                      Generated:{" "}
                      {new Date(aiAnalysis.metadata.generatedAt).toLocaleString(
                        "en-IN",
                      )}
                    </span>
                  </div>
                </div>
              )}

              <p className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400 dark:border-slate-800">
                AI-generated analysis is based on available saved financial
                records. Findings should be independently reviewed and are not
                an audit, verification of financial statements, or investment
                recommendation.
              </p>
            </div>
          </section>

          {/* SUMMARY CARDS */}

          <section>
            <div className="mb-4">
              <h2 className="text-lg font-bold tracking-tight">
                Financial Summary
              </h2>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Key financial figures for fiscal year {latestRecord.fiscal_year}
                .
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <SummaryCard
                title="Total Revenue"
                value={formatAmount(
                  latestRecord.revenue,
                  selectedCurrency,
                  selectedAmountUnit,
                )}
                description="Total income generated during this fiscal year."
                icon={TrendingUp}
                accent={COLORS.primary}
              />

              <SummaryCard
                title="Total Expenses"
                value={formatAmount(
                  latestRecord.expenses,
                  selectedCurrency,
                  selectedAmountUnit,
                )}
                description="Total expenses reported during this fiscal year."
                icon={Wallet}
                accent={COLORS.amber}
              />

              <SummaryCard
                title="Net Profit"
                value={formatAmount(
                  latestRecord.net_profit,
                  selectedCurrency,
                  selectedAmountUnit,
                )}
                description={`Profit margin: ${formatPercentage(latestMargin)}`}
                icon={Activity}
                accent={COLORS.teal}
              />

              <SummaryCard
                title="Total Assets"
                value={formatAmount(
                  latestRecord.total_assets,
                  selectedCurrency,
                  selectedAmountUnit,
                )}
                description="Total assets reported for this fiscal year."
                icon={BriefcaseBusiness}
                accent={COLORS.violet}
              />
            </div>
          </section>

          {/* CHARTS */}

          <section>
            <div className="mb-5">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight">
                  Financial Performance
                </h2>

                <span className="rounded-full bg-[#596BCB]/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#596BCB] dark:text-[#A8B3F4]">
                  Analytics
                </span>
              </div>

              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Explore revenue, profitability, financial position and growth
                across fiscal years.
              </p>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {/* REVENUE VS EXPENSES */}

              <ChartCard
                title="Revenue vs Expenses"
                description="See how much the company earns compared with what it spends."
                tag="Performance"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={revenueChartData}
                    margin={{ top: 10, right: 8, left: 12, bottom: 4 }}
                    barGap={8}
                  >
                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) =>
                        formatCompact(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                      width={78}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        formatAmount(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                      cursor={{ fill: "#596BCB", opacity: 0.06 }}
                    />

                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{
                        fontSize: 11,
                        paddingBottom: 18,
                      }}
                    />

                    <Bar
                      dataKey="revenue"
                      name="Revenue"
                      fill={COLORS.primary}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={34}
                    />

                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill={COLORS.amber}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={34}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* NET PROFIT */}

              <ChartCard
                title="Net Profit Trend"
                description="Follow how the company's profit changes from year to year."
                tag="Profitability"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={profitChartData}
                    margin={{ top: 12, right: 12, left: 12, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient
                        id="profitGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={COLORS.teal}
                          stopOpacity={0.38}
                        />
                        <stop
                          offset="95%"
                          stopColor={COLORS.teal}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) =>
                        formatCompact(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                      width={78}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        formatAmount(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                    />

                    <Area
                      type="monotone"
                      dataKey="netProfit"
                      name="Net Profit"
                      stroke={COLORS.teal}
                      strokeWidth={3}
                      fill="url(#profitGradient)"
                      activeDot={{
                        r: 6,
                        fill: COLORS.teal,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* PROFIT MARGIN */}

              <ChartCard
                title="Net Profit Margin"
                description="Understand how much profit remains from every unit of revenue."
                tag="Efficiency"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={marginChartData}
                    margin={{ top: 16, right: 16, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `${value}%`}
                      width={55}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        value === null || value === undefined
                          ? "Unavailable"
                          : `${Number(value).toFixed(2)}%`
                      }
                    />

                    <ReferenceLine
                      y={0}
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      opacity={0.5}
                    />

                    <Line
                      type="monotone"
                      dataKey="margin"
                      name="Net Profit Margin"
                      stroke={COLORS.violet}
                      strokeWidth={3}
                      dot={{
                        r: 5,
                        fill: COLORS.violet,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      activeDot={{
                        r: 7,
                        fill: COLORS.violet,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* FINANCIAL POSITION */}

              <ChartCard
                title="Financial Position"
                description="Compare the company's assets, liabilities and total debt."
                tag="Stability"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={positionChartData}
                    margin={{ top: 10, right: 8, left: 12, bottom: 4 }}
                    barGap={5}
                  >
                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) =>
                        formatCompact(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                      width={78}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        formatAmount(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                    />

                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{
                        fontSize: 11,
                        paddingBottom: 18,
                      }}
                    />

                    <Bar
                      dataKey="assets"
                      name="Assets"
                      fill={COLORS.primary}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={25}
                    />

                    <Bar
                      dataKey="liabilities"
                      name="Liabilities"
                      fill={COLORS.coral}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={25}
                    />

                    <Bar
                      dataKey="debt"
                      name="Debt"
                      fill={COLORS.amber}
                      radius={[5, 5, 0, 0]}
                      maxBarSize={25}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* OPERATING CASH FLOW */}

              <ChartCard
                title="Operating Cash Flow"
                description="Track the cash generated or used by normal business operations."
                tag="Cash Flow"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={cashFlowChartData}
                    margin={{ top: 12, right: 12, left: 12, bottom: 4 }}
                  >
                    <defs>
                      <linearGradient
                        id="cashFlowGradient"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor={COLORS.sky}
                          stopOpacity={0.4}
                        />
                        <stop
                          offset="95%"
                          stopColor={COLORS.sky}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>

                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) =>
                        formatCompact(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                      width={78}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        formatAmount(
                          Number(value),
                          selectedCurrency,
                          selectedAmountUnit,
                        )
                      }
                    />

                    <ReferenceLine
                      y={0}
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      opacity={0.5}
                    />

                    <Area
                      type="monotone"
                      dataKey="operatingCashFlow"
                      name="Operating Cash Flow"
                      stroke={COLORS.sky}
                      strokeWidth={3}
                      fill="url(#cashFlowGradient)"
                      activeDot={{
                        r: 6,
                        fill: COLORS.sky,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      connectNulls={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* YEAR OVER YEAR GROWTH */}

              <ChartCard
                title="Year-over-Year Growth"
                description="See how revenue and net profit change compared with the previous available year."
                tag="Growth"
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={growthChartData}
                    margin={{ top: 12, right: 12, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid {...gridStyle} vertical={false} />

                    <XAxis
                      dataKey="year"
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      dy={8}
                    />

                    <YAxis
                      tick={axisStyle}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `${value}%`}
                      width={55}
                    />

                    <Tooltip
                      contentStyle={chartTooltipStyle}
                      labelStyle={{
                        color: "#0f172a",
                        fontWeight: 700,
                        marginBottom: 6,
                      }}
                      formatter={(value) =>
                        value === null || value === undefined
                          ? "Unavailable"
                          : `${Number(value).toFixed(2)}%`
                      }
                    />

                    <ReferenceLine
                      y={0}
                      stroke="#94A3B8"
                      strokeDasharray="4 4"
                      opacity={0.6}
                    />

                    <Legend
                      verticalAlign="top"
                      align="right"
                      iconType="circle"
                      iconSize={8}
                      wrapperStyle={{
                        fontSize: 11,
                        paddingBottom: 18,
                      }}
                    />

                    <Line
                      type="monotone"
                      dataKey="revenueGrowth"
                      name="Revenue Growth"
                      stroke={COLORS.primary}
                      strokeWidth={3}
                      dot={{
                        r: 4,
                        fill: COLORS.primary,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      connectNulls={false}
                    />

                    <Line
                      type="monotone"
                      dataKey="profitGrowth"
                      name="Profit Growth"
                      stroke={COLORS.teal}
                      strokeWidth={3}
                      dot={{
                        r: 4,
                        fill: COLORS.teal,
                        stroke: "#ffffff",
                        strokeWidth: 2,
                      }}
                      connectNulls={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>
          </section>

          {/* ANALYSIS NOTES */}

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#596BCB]/10 text-[#596BCB]">
                <Activity size={17} />
              </span>

              <h2 className="font-bold">Understanding the Charts</h2>
            </div>

            <div className="mt-4 grid gap-4 text-sm leading-6 text-slate-500 dark:text-slate-400 sm:grid-cols-2">
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Revenue and Expenses
                </p>
                <p>
                  Taller revenue bars than expense bars indicate that revenue
                  exceeds expenses for that year.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Net Profit and Margin
                </p>
                <p>
                  Net profit shows the amount earned after expenses. Profit
                  margin shows profit as a percentage of revenue.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Financial Position
                </p>
                <p>
                  Compare assets with liabilities and debt to understand the
                  company's reported financial position.
                </p>
              </div>

              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Cash Flow and Growth
                </p>
                <p>
                  Cash flow tracks operating cash generation. Growth above zero
                  indicates an increase from the previous available year; below
                  zero indicates a decrease.
                </p>
              </div>
            </div>

            <div className="mt-5 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400 dark:border-slate-800 dark:text-slate-500">
              All charts are calculated from saved financial records. Growth
              compares with the previous available record and is unavailable
              when the previous value is missing or zero. Different currencies,
              amount units, and statement scopes are not combined. These
              visualizations are descriptive analysis, not an independent audit
              or verification of financial statements.
            </div>
          </section>

          {/* QUICK LINKS */}

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/dashboard/companies/${companyId}/financial-records`}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold transition hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              View Financial Records
            </Link>

            <Link
              href={`/dashboard/companies/${companyId}/financial-ratios`}
              className="rounded-xl bg-[#596BCB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4658B5]"
            >
              View Financial Ratios
            </Link>
          </div>
        </>
      ) : null}
    </div>
  );
}

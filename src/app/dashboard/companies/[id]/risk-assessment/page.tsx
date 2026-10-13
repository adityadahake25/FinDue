"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  LoaderCircle,
  RefreshCw,
  Save,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
};

type FinancialRecord = {
  id: string;
  fiscal_year: number;
  revenue: number | null;
  net_profit: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  current_assets: number | null;
  current_liabilities: number | null;
  total_debt: number | null;
};

type FinancialRatios = {
  financial_record_id: string;
  current_ratio: number | null;
  debt_to_equity_ratio: number | null;
  net_profit_margin: number | null;
  return_on_assets: number | null;
  asset_turnover_ratio: number | null;
};

type Finding = {
  title: string;
  severity: "low" | "medium" | "high" | "critical";
  explanation: string;
  recommendation: string;
};

type Assessment = {
  score: number;
  level: "low" | "medium" | "high" | "critical";
  findings: Finding[];
  recommendations: string[];
};

const levelStyles = {
  low: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
  medium:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
  high: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-900",
  critical:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
};

function assessFinancialRisk(
  record: FinancialRecord,
  ratios: FinancialRatios | null,
): Assessment {
  const findings: Finding[] = [];

  function addFinding(
    title: string,
    severity: Finding["severity"],
    explanation: string,
    recommendation: string,
  ) {
    findings.push({
      title,
      severity,
      explanation,
      recommendation,
    });
  }

  if (
    record.current_assets !== null &&
    record.current_liabilities !== null &&
    record.current_liabilities > 0
  ) {
    const currentRatio =
      ratios?.current_ratio ??
      record.current_assets / record.current_liabilities;

    if (currentRatio < 1) {
      addFinding(
        "Low short-term liquidity",
        "high",
        `The current ratio is ${currentRatio.toFixed(2)}. Current assets are below current liabilities.`,
        "Review short-term obligations, cash availability, and working-capital management.",
      );
    } else if (currentRatio < 1.5) {
      addFinding(
        "Limited liquidity buffer",
        "medium",
        `The current ratio is ${currentRatio.toFixed(2)}. The short-term liquidity buffer may be limited.`,
        "Monitor receivables, cash flows, and upcoming payment obligations.",
      );
    }
  }

  if (
    record.total_debt !== null &&
    record.total_assets !== null &&
    record.total_liabilities !== null
  ) {
    const equity = record.total_assets - record.total_liabilities;

    if (equity > 0) {
      const debtToEquity =
        ratios?.debt_to_equity_ratio ?? record.total_debt / equity;

      if (debtToEquity > 2) {
        addFinding(
          "High debt relative to equity",
          "high",
          `Debt-to-equity is ${debtToEquity.toFixed(2)}×, indicating substantial debt relative to estimated equity.`,
          "Review debt repayment schedules, borrowing costs, and options to strengthen equity.",
        );
      } else if (debtToEquity > 1) {
        addFinding(
          "Elevated leverage",
          "medium",
          `Debt-to-equity is ${debtToEquity.toFixed(2)}×.`,
          "Monitor borrowing levels and the company's ability to service its debt.",
        );
      }
    } else {
      addFinding(
        "Non-positive estimated equity",
        "critical",
        "Total liabilities are equal to or greater than total assets. The simplified equity estimate is not positive.",
        "Verify the financial statements and investigate the company's liabilities and capital position.",
      );
    }
  }

  if (
    record.revenue !== null &&
    record.revenue > 0 &&
    record.net_profit !== null
  ) {
    const margin =
      ratios?.net_profit_margin ?? (record.net_profit / record.revenue) * 100;

    if (margin < 0) {
      addFinding(
        "Net loss",
        "high",
        `Net profit margin is ${margin.toFixed(2)}%, indicating a loss for the period.`,
        "Review operating costs, pricing, and the factors contributing to the loss.",
      );
    } else if (margin < 5) {
      addFinding(
        "Low profit margin",
        "medium",
        `Net profit margin is ${margin.toFixed(2)}%.`,
        "Examine cost efficiency and revenue quality to identify opportunities to improve profitability.",
      );
    }
  }

  if (
    record.total_assets !== null &&
    record.total_assets > 0 &&
    record.net_profit !== null
  ) {
    const roa =
      ratios?.return_on_assets ??
      (record.net_profit / record.total_assets) * 100;

    if (roa < 0) {
      addFinding(
        "Negative return on assets",
        "high",
        `Return on assets is ${roa.toFixed(2)}%.`,
        "Investigate losses and whether company assets are being used effectively.",
      );
    }
  }

  if (
    record.revenue !== null &&
    record.revenue > 0 &&
    record.total_assets !== null &&
    record.total_assets > 0
  ) {
    const turnover =
      ratios?.asset_turnover_ratio ?? record.revenue / record.total_assets;

    if (turnover < 0.25) {
      addFinding(
        "Low asset turnover",
        "medium",
        `Asset turnover is ${turnover.toFixed(2)}×.`,
        "Compare asset utilization with previous years and relevant industry benchmarks.",
      );
    }
  }

  const points = {
    low: 10,
    medium: 20,
    high: 35,
    critical: 50,
  } as const;

  const score = Math.min(
    100,
    findings.reduce((total, finding) => total + points[finding.severity], 0),
  );

  const level: Assessment["level"] =
    score >= 70
      ? "critical"
      : score >= 45
        ? "high"
        : score >= 20
          ? "medium"
          : "low";

  const recommendations = findings.map((finding) => finding.recommendation);

  if (findings.length === 0) {
    recommendations.push(
      "Continue monitoring liquidity, leverage, profitability, and cash flows.",
      "Compare results across multiple fiscal years and use industry benchmarks before drawing conclusions.",
    );
  }

  return { score, level, findings, recommendations };
}

export default function RiskAssessmentPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;

  const [company, setCompany] = useState<Company | null>(null);
  const [record, setRecord] = useState<FinancialRecord | null>(null);
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAssessment = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");
    setAssessment(null);
    setRecord(null);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in to view risk assessments.");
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

      const { data: recordData, error: recordError } = await supabase
        .from("financial_records")
        .select(
          "id, fiscal_year, revenue, net_profit, total_assets, total_liabilities, current_assets, current_liabilities, total_debt",
        )
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .order("fiscal_year", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (recordError) throw recordError;

      if (!recordData) {
        setError(
          "No financial records found. Add a financial record before running an assessment.",
        );
        return;
      }

      const financialRecord = recordData as FinancialRecord;
      setRecord(financialRecord);

      const { data: ratioData, error: ratioError } = await supabase
        .from("financial_ratios")
        .select(
          "financial_record_id, current_ratio, debt_to_equity_ratio, net_profit_margin, return_on_assets, asset_turnover_ratio",
        )
        .eq("financial_record_id", financialRecord.id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (ratioError) throw ratioError;

      const calculatedAssessment = assessFinancialRisk(
        financialRecord,
        (ratioData as FinancialRatios | null) ?? null,
      );

      setAssessment(calculatedAssessment);
    } catch (err) {
      console.error("Error loading risk assessment:", err);
      setError("Unable to calculate risk assessment. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    if (companyId) {
      void loadAssessment();
    }
  }, [companyId, loadAssessment]);

  async function saveAssessment() {
    if (!record || !assessment) {
      setError("Calculate an assessment before saving.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please sign in again before saving.");
      }

      const payload = {
        user_id: user.id,
        company_id: companyId,
        financial_record_id: record.id,
        risk_score: assessment.score,
        risk_level: assessment.level,
        findings: assessment.findings,
        recommendations: assessment.recommendations,
        assessment_status: "completed",
        assessed_at: new Date().toISOString(),
      };

      const { data: existingAssessment, error: lookupError } = await supabase
        .from("risk_assessments")
        .select("id")
        .eq("company_id", companyId)
        .eq("financial_record_id", record.id)
        .eq("user_id", user.id)
        .order("assessed_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lookupError) throw lookupError;

      if (existingAssessment) {
        const { data, error: updateError } = await supabase
          .from("risk_assessments")
          .update(payload)
          .eq("id", existingAssessment.id)
          .eq("company_id", companyId)
          .eq("user_id", user.id)
          .select("id");

        if (updateError) throw updateError;

        if (!data || data.length === 0) {
          throw new Error("The existing assessment could not be updated.");
        }

        setSuccess("Risk assessment updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("risk_assessments")
          .insert(payload);

        if (insertError) throw insertError;

        setSuccess("Risk assessment saved successfully.");
      }

      setSuccess("Risk assessment saved successfully.");
    } catch (err) {
      console.error("Error saving risk assessment:", err);
      setError(
        err instanceof Error ? err.message : "Unable to save risk assessment.",
      );
    } finally {
      setSaving(false);
    }
  }

  const LevelIcon =
    assessment?.level === "low"
      ? ShieldCheck
      : assessment?.level === "medium"
        ? AlertTriangle
        : ShieldAlert;

  return (
    <div className="mx-auto max-w-7xl space-y-7 text-slate-900 dark:text-slate-100">
      <div>
        <Link
          href={`/dashboard/companies/${companyId}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#3a56b5] dark:text-slate-400"
        >
          <ArrowLeft size={16} />
          Back to Company
        </Link>

        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Financial Risk Assessment
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {company
                ? `Rule-based financial indicators for ${company.name}`
                : "Evaluate financial risk indicators"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAssessment()}
            disabled={loading || saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <RefreshCw size={16} />
            Recalculate
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
          {error.startsWith("No financial records") && (
            <div className="mt-3">
              <Link
                href={`/dashboard/companies/${companyId}/financial-records`}
                className="font-semibold underline"
              >
                Go to Financial Records
              </Link>
            </div>
          )}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {success}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-500">
          <LoaderCircle size={21} className="animate-spin" />
          Calculating financial risks...
        </div>
      ) : assessment && record ? (
        <>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
            <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  Overall Risk Indicator
                </p>
                <div className="mt-3 flex items-baseline gap-3">
                  <span className="text-5xl font-bold tracking-tight">
                    {assessment.score}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    / 100
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Fiscal Year {record.fiscal_year}
                </p>
              </div>

              <div
                className={`inline-flex items-center gap-3 self-start rounded-xl border px-4 py-3 ${levelStyles[assessment.level]}`}
              >
                <LevelIcon size={23} />
                <div>
                  <p className="text-xs font-medium opacity-80">
                    Rule-based level
                  </p>
                  <p className="text-lg font-bold capitalize">
                    {assessment.level}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  assessment.level === "low"
                    ? "bg-emerald-500"
                    : assessment.level === "medium"
                      ? "bg-amber-500"
                      : assessment.level === "high"
                        ? "bg-orange-500"
                        : "bg-rose-500"
                }`}
                style={{ width: `${assessment.score}%` }}
              />
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500 dark:text-slate-400">
              Prototype indicator based on selected financial rules, not a
              validated credit rating. A low score does not guarantee financial
              health, and missing inputs may limit the assessment.
            </p>
          </section>

          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold">Risk findings</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {assessment.findings.length} potential{" "}
                {assessment.findings.length === 1 ? "issue" : "issues"}{" "}
                identified by the current rules.
              </p>
            </div>

            {assessment.findings.length === 0 ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 dark:border-emerald-900 dark:bg-emerald-950/30">
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-0.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    size={23}
                  />
                  <div>
                    <h3 className="font-semibold">
                      No issues triggered by the current rules
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      This does not prove that the company is low-risk. Some
                      indicators may be unavailable, and other financial,
                      operational, or industry risks are not assessed yet.
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {assessment.findings.map((finding, index) => (
                  <article
                    key={`${finding.title}-${index}`}
                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold">{finding.title}</h3>
                          <span
                            className={`rounded-full border px-2.5 py-1 text-xs font-semibold capitalize ${levelStyles[finding.severity]}`}
                          >
                            {finding.severity}
                          </span>
                        </div>

                        <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">
                          {finding.explanation}
                        </p>

                        <div className="mt-4 rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                            Suggested action
                          </p>
                          <p className="mt-2 text-sm leading-6">
                            {finding.recommendation}
                          </p>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <h2 className="font-bold">Recommendations</h2>
            <ul className="mt-4 space-y-3">
              {assessment.recommendations.map((recommendation, index) => (
                <li
                  key={`${recommendation}-${index}`}
                  className="flex items-start gap-3 text-sm leading-6 text-slate-600 dark:text-slate-300"
                >
                  <CheckCircle2
                    size={17}
                    className="mt-1 shrink-0 text-[#3a56b5]"
                  />
                  <span>{recommendation}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-bold">Save assessment</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Store the current score, findings, and recommendations in
                Supabase.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void saveAssessment()}
              disabled={saving || loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2e4699] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}
              {saving ? "Saving..." : "Save Assessment"}
            </button>
          </section>
        </>
      ) : null}
    </div>
  );
}

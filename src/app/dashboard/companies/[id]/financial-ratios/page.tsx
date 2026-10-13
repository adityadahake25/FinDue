"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  LoaderCircle,
  TrendingUp,
  Wallet,
  Scale,
  Percent,
  Activity,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type FinancialRecord = {
  id: string;
  fiscal_year: number;
  currency: string;
  revenue: number | null;
  net_profit: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  current_assets: number | null;
  current_liabilities: number | null;
  total_debt: number | null;
};

type Company = {
  id: string;
  name: string;
};

type RatioDefinition = {
  label: string;
  description: string;
  icon: typeof TrendingUp;
  calculate: (record: FinancialRecord) => number | null;
};

function calculateRatio(
  numerator: number | null,
  denominator: number | null,
  multiplier = 1,
): number | null {
  if (
    numerator === null ||
    denominator === null ||
    !Number.isFinite(numerator) ||
    !Number.isFinite(denominator) ||
    denominator === 0
  ) {
    return null;
  }

  const result = (numerator / denominator) * multiplier;

  return Number.isFinite(result) ? result : null;
}

function formatRatio(value: number | null, suffix: string): string {
  if (value === null || !Number.isFinite(value)) {
    return "Unavailable";
  }

  return `${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}${suffix}`;
}

export default function FinancialRatiosPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;

  const [company, setCompany] = useState<Company | null>(null);
  const [records, setRecords] = useState<FinancialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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
        setError("Please sign in to view financial ratios.");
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
          "id, fiscal_year, currency, revenue, net_profit, total_assets, total_liabilities, current_assets, current_liabilities, total_debt",
        )
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .order("fiscal_year", { ascending: false });

      if (recordsError) throw recordsError;

      setRecords((recordsData ?? []) as FinancialRecord[]);
    } catch (err) {
      console.error("Error loading financial ratios:", err);
      setError("Unable to load financial data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    if (companyId) {
      void loadData();
    }
  }, [companyId, loadData]);

  const ratioDefinitions: RatioDefinition[] = [
    {
      label: "Current Ratio",
      description: "Current assets relative to current liabilities.",
      icon: Wallet,
      calculate: (record) =>
        calculateRatio(record.current_assets, record.current_liabilities),
    },
    {
      label: "Debt-to-Equity",
      description: "Total debt relative to estimated shareholders' equity.",
      icon: Scale,
      calculate: (record) => {
        const equity =
          record.total_assets !== null && record.total_liabilities !== null
            ? record.total_assets - record.total_liabilities
            : null;

        return calculateRatio(record.total_debt, equity);
      },
    },
    {
      label: "Net Profit Margin",
      description: "Net profit as a percentage of revenue.",
      icon: Percent,
      calculate: (record) =>
        calculateRatio(record.net_profit, record.revenue, 100),
    },
    {
      label: "Return on Assets",
      description: "Net profit as a percentage of total assets.",
      icon: TrendingUp,
      calculate: (record) =>
        calculateRatio(record.net_profit, record.total_assets, 100),
    },
    {
      label: "Asset Turnover",
      description: "Revenue relative to total assets.",
      icon: Activity,
      calculate: (record) =>
        calculateRatio(record.revenue, record.total_assets),
    },
  ];

  async function handleSaveRatios() {
    setError("");
    setSuccess("");

    if (records.length === 0) {
      setError("Add a financial record before saving ratios.");
      return;
    }

    setSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const rows = records.map((record) => {
        const calculatedValues: Record<string, number | null> = {};

        for (const definition of ratioDefinitions) {
          const value = definition.calculate(record);

          const columnMap: Record<string, string> = {
            "Current Ratio": "current_ratio",
            "Debt-to-Equity": "debt_to_equity_ratio",
            "Net Profit Margin": "net_profit_margin",
            "Return on Assets": "return_on_assets",
            "Asset Turnover": "asset_turnover_ratio",
          };

          calculatedValues[columnMap[definition.label]] = value;
        }

        return {
          ...calculatedValues,
          user_id: user.id,
          company_id: companyId,
          financial_record_id: record.id,
          calculated_at: new Date().toISOString(),
        };
      });

      const { error: saveError } = await supabase
        .from("financial_ratios")
        .upsert(rows, {
          onConflict: "financial_record_id",
        });

      if (saveError) {
        console.error("Supabase ratio save error:", saveError);
        throw new Error(`Unable to save ratios: ${saveError.message}`);
      }

      setSuccess(
        `Successfully saved ratios for ${rows.length} financial ${
          rows.length === 1 ? "record" : "records"
        }.`,
      );
    } catch (err) {
      console.error("Error saving financial ratios:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save financial ratios. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function getRatioSuffix(label: string): string {
    return label === "Net Profit Margin" || label === "Return on Assets"
      ? "%"
      : "×";
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7 text-slate-900 dark:text-slate-100">
      <div>
        <Link
          href={`/dashboard/companies/${companyId}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#3a56b5] dark:text-slate-400 dark:hover:text-blue-400"
        >
          <ArrowLeft size={16} />
          Back to Company
        </Link>

        <div className="mt-4">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Financial Ratios
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            {company
              ? `Calculated financial indicators for ${company.name}`
              : "Calculated indicators from saved financial records"}
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex min-h-48 items-center justify-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <LoaderCircle size={21} className="animate-spin" />
          Loading financial data...
        </div>
      ) : !error && records.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <Calculator className="mx-auto text-[#3a56b5]" size={32} />
          <h2 className="mt-4 font-semibold">No financial records available</h2>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Add a financial record before calculating ratios.
          </p>
          <Link
            href={`/dashboard/companies/${companyId}/financial-records`}
            className="mt-5 inline-flex rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2e4699]"
          >
            Go to Financial Records
          </Link>
        </section>
      ) : !error ? (
        <>
          <section className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200">
            <strong>Calculated from saved data.</strong> Ratios are calculated
            from each saved financial record. After editing financial data,
            revisit or refresh this page and save again. Unavailable values
            indicate missing inputs or a zero denominator.
          </section>

          <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Save the latest calculated ratios to your financial database.
            </p>

            <button
              type="button"
              onClick={() => void handleSaveRatios()}
              disabled={saving || loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2e4699] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <Calculator size={17} />
              )}
              {saving ? "Saving Ratios..." : "Recalculate & Save"}
            </button>
          </section>

          {success && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              {success}
            </div>
          )}

          {records.map((record) => (
            <section key={record.id} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">
                  Fiscal Year {record.fiscal_year}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Currency: {record.currency}
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ratioDefinitions.map((definition) => {
                  const Icon = definition.icon;
                  const value = definition.calculate(record);

                  return (
                    <div
                      key={definition.label}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                            {definition.label}
                          </p>
                          <p className="mt-3 text-2xl font-bold tracking-tight">
                            {formatRatio(
                              value,
                              getRatioSuffix(definition.label),
                            )}
                          </p>
                        </div>

                        <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
                          <Icon size={20} />
                        </div>
                      </div>

                      <p className="mt-3 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        {definition.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </>
      ) : null}
    </div>
  );
}

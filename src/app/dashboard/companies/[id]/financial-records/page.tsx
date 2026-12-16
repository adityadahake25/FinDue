"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import * as XLSX from "xlsx";

type Company = {
  id: string;
  name: string;
};

type FinancialRecord = {
  id: string;
  company_id: string;
  fiscal_year: number;
  currency: string;
  amount_unit: string;
  statement_scope: string;
  revenue: number | null;
  expenses: number | null;
  net_profit: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  current_assets: number | null;
  current_liabilities: number | null;
  total_debt: number | null;
  operating_cash_flow: number | null;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#3a56b5] focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:focus:ring-blue-950";

const fields = [
  { key: "revenue", label: "Revenue", placeholder: "e.g. 5000000" },
  { key: "expenses", label: "Expenses", placeholder: "e.g. 3500000" },
  { key: "net_profit", label: "Net Profit", placeholder: "e.g. 1500000" },
  { key: "total_assets", label: "Total Assets", placeholder: "e.g. 8000000" },
  {
    key: "total_liabilities",
    label: "Total Liabilities",
    placeholder: "e.g. 3000000",
  },
  { key: "total_debt", label: "Total Debt", placeholder: "e.g. 2000000" },
  {
    key: "current_assets",
    label: "Current Assets",
    placeholder: "e.g. 2500000",
  },
  {
    key: "current_liabilities",
    label: "Current Liabilities",
    placeholder: "e.g. 1200000",
  },
  {
    key: "operating_cash_flow",
    label: "Operating Cash Flow",
    placeholder: "e.g. 900000",
  },
] as const;

type NumericField = (typeof fields)[number]["key"];

type FormValues = Record<NumericField, string>;

const importTargets = [
  { key: "fiscal_year", label: "Fiscal Year" },
  { key: "currency", label: "Currency" },
  { key: "amount_unit", label: "Amount Unit" },
  { key: "statement_scope", label: "Statement Scope" },
  ...fields.map((field) => ({
    key: field.key,
    label: field.label,
  })),
] as const;

const emptyValues: FormValues = {
  revenue: "",
  expenses: "",
  net_profit: "",
  total_assets: "",
  total_liabilities: "",
  total_debt: "",
  current_assets: "",
  current_liabilities: "",
  operating_cash_flow: "",
};

export default function FinancialRecordsPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();

  const companyId = params.id;
  const documentId = searchParams.get("documentId");

  const [company, setCompany] = useState<Company | null>(null);
  const [records, setRecords] = useState<FinancialRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [fiscalYear, setFiscalYear] = useState("2026");
  const [currency, setCurrency] = useState("INR");
  const [amountUnit, setAmountUnit] = useState("rupees");
  const [statementScope, setStatementScope] = useState("unknown");
  const [values, setValues] = useState<FormValues>({ ...emptyValues });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [importLoading, setImportLoading] = useState(false);
  const [importSaving, setImportSaving] = useState(false);
  const [importError, setImportError] = useState("");
  const [spreadsheetName, setSpreadsheetName] = useState("");
  const [spreadsheetHeaders, setSpreadsheetHeaders] = useState<string[]>([]);
  const [spreadsheetRows, setSpreadsheetRows] = useState<
    Record<string, unknown>[]
  >([]);

  const [spreadsheetMapping, setSpreadsheetMapping] = useState<
    Record<string, string>
  >({});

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
        setError("Please sign in again to view financial records.");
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
          "id, company_id, fiscal_year, currency, amount_unit, statement_scope, revenue, expenses, net_profit, total_assets, total_liabilities, current_assets, current_liabilities, total_debt, operating_cash_flow",
        )
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .order("fiscal_year", { ascending: false });

      if (recordError) throw recordError;

      setRecords((recordData ?? []) as FinancialRecord[]);
    } catch (err) {
      console.error("Error loading financial records:", err);
      setError("Unable to load financial records. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => {
    if (companyId) void loadData();
  }, [companyId, loadData]);

  useEffect(() => {
    if (!documentId || !companyId) return;

    let cancelled = false;

    async function loadSpreadsheetForImport() {
      setImportLoading(true);
      setImportError("");
      setSpreadsheetName("");
      setSpreadsheetHeaders([]);
      setSpreadsheetRows([]);

      try {
        const supabase = createClient();

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          throw new Error("Please sign in again to import this spreadsheet.");
        }

        // Verify that this document belongs to the current user and company.
        const { data: document, error: documentError } = await supabase
          .from("documents")
          .select("id, file_name, file_type, storage_path")
          .eq("id", documentId)
          .eq("company_id", companyId)
          .eq("user_id", user.id)
          .single();

        if (documentError || !document) {
          throw new Error("Spreadsheet not found or you do not have access.");
        }

        const supportedTypes = [
          "text/csv",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
        ];

        if (!supportedTypes.includes(document.file_type)) {
          throw new Error(
            "The selected document is not a supported spreadsheet.",
          );
        }

        // Download the already-uploaded file from private Supabase Storage.
        const { data: file, error: downloadError } = await supabase.storage
          .from("financial-documents")
          .download(document.storage_path);

        if (downloadError || !file) {
          throw new Error("Unable to download the spreadsheet from storage.");
        }

        const workbook = XLSX.read(await file.arrayBuffer(), {
          type: "array",
        });

        const firstSheetName = workbook.SheetNames[0];

        if (!firstSheetName) {
          throw new Error("The spreadsheet does not contain any worksheets.");
        }

        const worksheet = workbook.Sheets[firstSheetName];

        const rawRows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
          header: 1,
          defval: "",
          raw: false,
        });

        if (rawRows.length < 2) {
          throw new Error(
            "The spreadsheet must contain a header row and at least one data row.",
          );
        }

        const originalHeaders = rawRows[0].map((value, index) => {
          const header = String(value ?? "").trim();
          return header || `Column ${index + 1}`;
        });

        // Make duplicate or blank column names unique.
        const usedHeaders = new Set<string>();

        const headers = originalHeaders.map((header) => {
          let uniqueHeader = header;
          let suffix = 2;

          while (usedHeaders.has(uniqueHeader.toLowerCase())) {
            uniqueHeader = `${header} (${suffix})`;
            suffix += 1;
          }

          usedHeaders.add(uniqueHeader.toLowerCase());
          return uniqueHeader;
        });

        const rows = rawRows.slice(1).map((row) => {
          const record: Record<string, unknown> = {};

          headers.forEach((header, index) => {
            record[header] = row[index] ?? "";
          });

          return record;
        });

        const nonEmptyRows = rows.filter((row) =>
          Object.values(row).some((value) => String(value ?? "").trim() !== ""),
        );

        if (nonEmptyRows.length === 0) {
          throw new Error(
            "No financial data rows were found in the spreadsheet.",
          );
        }

        if (cancelled) return;

        setSpreadsheetName(document.file_name);

        const normalizeHeader = (value: string) =>
          value.toLowerCase().replace(/[^a-z0-9]/g, "");

        const headerAliases: Record<string, string[]> = {
          fiscal_year: ["fiscalyear", "financialyear", "year", "fy"],
          currency: ["currency", "currencycode"],
          amount_unit: [
            "amountunit",
            "unit",
            "units",
            "financialunit",
            "reportingunit",
          ],
          statement_scope: ["statementscope", "scope", "reportingscope"],
          revenue: [
            "revenue",
            "totalrevenue",
            "sales",
            "totalsales",
            "turnover",
          ],
          expenses: ["expenses", "totalexpenses", "expenditure", "costs"],
          net_profit: ["netprofit", "profitaftertax", "pat", "netincome"],
          total_assets: ["totalassets", "assets"],
          total_liabilities: ["totalliabilities", "liabilities"],
          total_debt: ["totaldebt", "debt", "borrowings"],
          current_assets: ["currentassets"],
          current_liabilities: ["currentliabilities"],
          operating_cash_flow: [
            "operatingcashflow",
            "cashflowfromoperations",
            "cashfromoperations",
          ],
        };

        const detectedMapping: Record<string, string> = {};

        for (const target of importTargets) {
          const aliases = headerAliases[target.key] ?? [];

          const matchedHeader = headers.find((header) =>
            aliases.includes(normalizeHeader(header)),
          );

          if (matchedHeader) {
            detectedMapping[target.key] = matchedHeader;
          }
        }

        setSpreadsheetMapping(detectedMapping);

        setSpreadsheetHeaders(headers);
        setSpreadsheetRows(nonEmptyRows);
      } catch (err) {
        if (!cancelled) {
          setImportError(
            err instanceof Error
              ? err.message
              : "Unable to read the spreadsheet.",
          );
        }
      } finally {
        if (!cancelled) {
          setImportLoading(false);
        }
      }
    }

    void loadSpreadsheetForImport();

    return () => {
      cancelled = true;
    };
  }, [documentId, companyId]);

  function resetForm() {
    setValues({ ...emptyValues });
    setFiscalYear("2026");
    setCurrency("INR");
    setAmountUnit("rupees");
    setStatementScope("unknown");
    setEditingId(null);
    setFormOpen(false);
  }

  function startEditing(record: FinancialRecord) {
    setError("");
    setSuccess("");
    setEditingId(record.id);
    setFiscalYear(String(record.fiscal_year));
    setCurrency(record.currency || "INR");
    setAmountUnit(record.amount_unit || "rupees");
    setStatementScope(record.statement_scope || "unknown");

    const nextValues = { ...emptyValues };
    for (const field of fields) {
      const value = record[field.key];
      nextValues[field.key] = value == null ? "" : String(value);
    }

    setValues(nextValues);
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const year = Number(fiscalYear);

    if (!Number.isInteger(year) || year < 1900 || year > 2200) {
      setError("Enter a valid fiscal year between 1900 and 2200.");
      return;
    }

    const numericValues: Record<string, number | null> = {};

    for (const field of fields) {
      const raw = values[field.key].trim();

      if (raw === "") {
        numericValues[field.key] = null;
        continue;
      }

      const number = Number(raw);

      if (!Number.isFinite(number) || number < 0) {
        setError(`${field.label} must be a valid non-negative number.`);
        return;
      }

      numericValues[field.key] = number;
    }

    setSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Your session has expired. Please sign in again.");
        return;
      }

      const payload = {
        ...numericValues,
        fiscal_year: year,
        currency,
        amount_unit: amountUnit,
        statement_scope: statementScope,
      };

      if (editingId) {
        const { data, error: updateError } = await supabase
          .from("financial_records")
          .update(payload)
          .eq("id", editingId)
          .eq("company_id", companyId)
          .eq("user_id", user.id)
          .select("id");

        if (updateError) throw updateError;
        if (!data?.length) throw new Error("No financial record was updated.");

        setSuccess("Financial record updated successfully.");
      } else {
        const { error: insertError } = await supabase
          .from("financial_records")
          .insert({
            ...payload,
            company_id: companyId,
            user_id: user.id,
          });

        if (insertError) {
          if (insertError.code === "23505") {
            throw new Error(
              "A record for this fiscal year already exists. Edit that record instead.",
            );
          }
          throw insertError;
        }

        setSuccess("Financial record saved successfully.");
      }

      resetForm();
      await loadData();
    } catch (err) {
      console.error("Error saving financial record:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save the financial record.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleSpreadsheetImport() {
    setImportError("");
    setError("");
    setSuccess("");

    if (!documentId) {
      setImportError("No source spreadsheet was selected.");
      return;
    }

    if (!spreadsheetRows.length || !spreadsheetHeaders.length) {
      setImportError("There is no spreadsheet data to import.");
      return;
    }

    const yearHeader = spreadsheetMapping.fiscal_year;

    if (!yearHeader) {
      setImportError("Map a spreadsheet column to Fiscal Year.");
      return;
    }

    const currencyHeader = spreadsheetMapping.currency;
    const supportedCurrencies = ["INR", "USD", "EUR", "GBP"];

    const amountUnitHeader = spreadsheetMapping.amount_unit;
    const statementScopeHeader = spreadsheetMapping.statement_scope;

    const supportedAmountUnits = [
      "rupees",
      "thousands",
      "lakhs",
      "millions",
      "crores",
    ];

    const supportedStatementScopes = ["consolidated", "standalone", "unknown"];

    const existingYears = new Set(records.map((record) => record.fiscal_year));
    const importedYears = new Set<number>();

    const rowsToInsert: Record<string, unknown>[] = [];
    const validationErrors: string[] = [];

    for (let index = 0; index < spreadsheetRows.length; index++) {
      const row = spreadsheetRows[index];
      const rowNumber = index + 2;

      const rawYear = String(row[yearHeader] ?? "").trim();
      const year = Number(rawYear);

      if (!rawYear || !Number.isInteger(year) || year < 1900 || year > 2200) {
        validationErrors.push(
          `Row ${rowNumber}: Invalid or missing fiscal year.`,
        );
        continue;
      }

      if (existingYears.has(year)) {
        validationErrors.push(
          `Row ${rowNumber}: A financial record for ${year} already exists.`,
        );
        continue;
      }

      if (importedYears.has(year)) {
        validationErrors.push(
          `Row ${rowNumber}: Fiscal year ${year} appears more than once in the spreadsheet.`,
        );
        continue;
      }

      let rowCurrency = currencyHeader
        ? String(row[currencyHeader] ?? "")
            .trim()
            .toUpperCase()
        : "INR";

      if (!rowCurrency) rowCurrency = "INR";

      if (!supportedCurrencies.includes(rowCurrency)) {
        validationErrors.push(
          `Row ${rowNumber}: Unsupported currency "${rowCurrency}".`,
        );
        continue;
      }
      let rowAmountUnit = amountUnitHeader
        ? String(row[amountUnitHeader] ?? "")
            .trim()
            .toLowerCase()
        : "rupees";

      if (!rowAmountUnit) rowAmountUnit = "rupees";

      if (!supportedAmountUnits.includes(rowAmountUnit)) {
        validationErrors.push(
          `Row ${rowNumber}: Unsupported amount unit "${rowAmountUnit}".`,
        );
        continue;
      }

      let rowStatementScope = statementScopeHeader
        ? String(row[statementScopeHeader] ?? "")
            .trim()
            .toLowerCase()
        : "unknown";

      if (!rowStatementScope) rowStatementScope = "unknown";

      if (!supportedStatementScopes.includes(rowStatementScope)) {
        validationErrors.push(
          `Row ${rowNumber}: Unsupported statement scope "${rowStatementScope}".`,
        );
        continue;
      }

      const numericValues: Record<string, number | null> = {};
      let hasFinancialValue = false;
      let rowHasError = false;

      for (const field of fields) {
        const header = spreadsheetMapping[field.key];

        if (!header) {
          numericValues[field.key] = null;
          continue;
        }

        const rawValue = String(row[header] ?? "").trim();

        if (!rawValue) {
          numericValues[field.key] = null;
          continue;
        }

        const parsedValue = Number(rawValue.replace(/,/g, ""));

        if (!Number.isFinite(parsedValue) || parsedValue < 0) {
          validationErrors.push(
            `Row ${rowNumber}: ${field.label} must be a valid non-negative number.`,
          );
          rowHasError = true;
          break;
        }

        numericValues[field.key] = parsedValue;
        hasFinancialValue = true;
      }

      if (rowHasError) continue;

      if (!hasFinancialValue) {
        validationErrors.push(
          `Row ${rowNumber}: At least one financial amount is required.`,
        );
        continue;
      }

      importedYears.add(year);

      rowsToInsert.push({
        ...numericValues,
        fiscal_year: year,
        currency: rowCurrency,
        amount_unit: rowAmountUnit,
        statement_scope: rowStatementScope,
      });
    }

    if (validationErrors.length > 0) {
      setImportError(
        `Please correct these issues before importing:\n${validationErrors.join("\n")}`,
      );
      return;
    }

    if (!rowsToInsert.length) {
      setImportError("No valid financial records were found.");
      return;
    }

    const confirmed = window.confirm(
      `You are about to import ${rowsToInsert.length} financial records for ${rowsToInsert
        .map((row) => row.fiscal_year)
        .join(", ")}. Continue?`,
    );

    if (!confirmed) return;

    setImportSaving(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const payload = rowsToInsert.map((row) => ({
        ...row,
        company_id: companyId,
        user_id: user.id,
        document_id: documentId,
      }));

      const { error: insertError } = await supabase
        .from("financial_records")
        .insert(payload);

      if (insertError) {
        if (insertError.code === "23505") {
          throw new Error(
            "A financial record for one of these fiscal years already exists. Refresh the page and check your records.",
          );
        }

        throw insertError;
      }

      await loadData();

      setSuccess(
        `Successfully imported ${payload.length} financial records from ${spreadsheetName}.`,
      );

      setImportError("");
    } catch (err) {
      console.error("Spreadsheet import error:", err);

      setImportError(
        err instanceof Error
          ? err.message
          : "Unable to import spreadsheet records.",
      );
    } finally {
      setImportSaving(false);
    }
  }

  async function handleDelete(record: FinancialRecord) {
    if (
      !window.confirm(
        `Delete the financial record for fiscal year ${record.fiscal_year}? This cannot be undone.`,
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");
    setDeletingId(record.id);

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Please sign in again before deleting records.");
        return;
      }

      const { data, error: deleteError } = await supabase
        .from("financial_records")
        .delete()
        .eq("id", record.id)
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .select("id");

      if (deleteError) throw deleteError;
      if (!data?.length) throw new Error("No financial record was deleted.");

      if (editingId === record.id) resetForm();

      setSuccess("Financial record deleted successfully.");
      await loadData();
    } catch (err) {
      console.error("Error deleting financial record:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete the financial record.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const formatAmount = (amount: number | null, code: string, unit: string) => {
    if (amount == null) return "—";

    const formattedAmount = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(amount);

    return unit === "rupees" ? formattedAmount : `${formattedAmount} ${unit}`;
  };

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
              Financial Records
            </h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {company
                ? `Financial data for ${company.name}`
                : "Manage yearly financial data"}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setError("");
              setSuccess("");

              if (formOpen && !editingId) {
                resetForm();
              } else {
                setEditingId(null);
                setFiscalYear("2026");
                setCurrency("INR");
                setAmountUnit("rupees");
                setStatementScope("unknown");
                setValues({ ...emptyValues });
                setFormOpen(true);
              }
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2e4699]"
          >
            <Plus size={17} />
            Add Financial Record
          </button>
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

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {success}
        </div>
      )}

      {documentId && (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <div>
            <h2 className="text-lg font-bold">Import spreadsheet</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Review the spreadsheet and map its columns to FinDue financial
              fields before importing.
            </p>
          </div>

          {importLoading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Reading spreadsheet...
            </div>
          )}

          {importError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {importError}
            </div>
          )}

          {!importLoading && spreadsheetRows.length > 0 && (
            <>
              <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-semibold">{spreadsheetName}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {spreadsheetRows.length} data rows ·{" "}
                  {spreadsheetHeaders.length} columns detected
                </p>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold">
                  Map spreadsheet columns
                </h3>

                <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
                  FinDue has automatically matched recognizable headers. Review
                  or change each selection. Choose "Not mapped" for fields that
                  are not present.
                </p>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {importTargets.map((target) => (
                    <div key={target.key}>
                      <label
                        htmlFor={`mapping-${target.key}`}
                        className="mb-2 block text-sm font-medium"
                      >
                        {target.label}
                      </label>

                      <select
                        id={`mapping-${target.key}`}
                        value={spreadsheetMapping[target.key] ?? ""}
                        onChange={(event) =>
                          setSpreadsheetMapping((previous) => ({
                            ...previous,
                            [target.key]: event.target.value,
                          }))
                        }
                        className={inputClass}
                      >
                        <option value="">Not mapped</option>
                        {spreadsheetHeaders.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-semibold">Data preview</h3>

                <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
                  Showing up to the first 5 rows of your spreadsheet.
                </p>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm dark:divide-slate-700">
                    <thead className="bg-slate-50 dark:bg-slate-800">
                      <tr>
                        {spreadsheetHeaders.map((header) => (
                          <th
                            key={header}
                            className="whitespace-nowrap px-4 py-3 font-semibold"
                          >
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {spreadsheetRows.slice(0, 5).map((row, rowIndex) => (
                        <tr key={rowIndex}>
                          {spreadsheetHeaders.map((header) => (
                            <td
                              key={header}
                              className="whitespace-nowrap px-4 py-3 text-slate-600 dark:text-slate-300"
                            >
                              {String(row[header] ?? "") || "—"}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-5 dark:border-slate-700 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Review your mappings and data before importing. Existing
                    financial records will not be overwritten.
                  </p>

                  <button
                    type="button"
                    onClick={handleSpreadsheetImport}
                    disabled={
                      importSaving ||
                      importLoading ||
                      spreadsheetRows.length === 0
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2e4699] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {importSaving ? (
                      <>
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                        Importing...
                      </>
                    ) : (
                      <>
                        <Save className="h-4 w-4" />
                        Import {spreadsheetRows.length} Records
                      </>
                    )}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {formOpen && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-lg font-bold">
            {editingId ? "Edit financial record" : "Add financial record"}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Enter values from the company’s financial statements. Blank amounts
            will be saved as empty values.
          </p>

          <form onSubmit={handleSave} className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="fiscal-year"
                  className="mb-2 block text-sm font-medium"
                >
                  Fiscal year
                </label>
                <input
                  id="fiscal-year"
                  type="number"
                  min="1900"
                  max="2200"
                  required
                  value={fiscalYear}
                  onChange={(event) => setFiscalYear(event.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="currency"
                  className="mb-2 block text-sm font-medium"
                >
                  Currency
                </label>
                <select
                  id="currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className={inputClass}
                >
                  <option value="INR">INR — Indian Rupee</option>
                  <option value="USD">USD — US Dollar</option>
                  <option value="EUR">EUR — Euro</option>
                  <option value="GBP">GBP — British Pound</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="amount-unit"
                  className="mb-2 block text-sm font-medium"
                >
                  Amount Unit
                </label>
                <select
                  id="amount-unit"
                  value={amountUnit}
                  onChange={(event) => setAmountUnit(event.target.value)}
                  className={inputClass}
                >
                  <option value="rupees">Rupees</option>
                  <option value="thousands">Thousands</option>
                  <option value="lakhs">Lakhs</option>
                  <option value="millions">Millions</option>
                  <option value="crores">Crores</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="statement-scope"
                  className="mb-2 block text-sm font-medium"
                >
                  Statement Scope
                </label>
                <select
                  id="statement-scope"
                  value={statementScope}
                  onChange={(event) => setStatementScope(event.target.value)}
                  className={inputClass}
                >
                  <option value="unknown">Unknown</option>
                  <option value="consolidated">Consolidated</option>
                  <option value="standalone">Standalone</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="amount-unit"
                  className="mb-2 block text-sm font-medium"
                >
                  Amount Unit
                </label>
                <select
                  id="amount-unit"
                  value={amountUnit}
                  onChange={(event) => setAmountUnit(event.target.value)}
                  className={inputClass}
                >
                  <option value="rupees">Rupees</option>
                  <option value="thousands">Thousands</option>
                  <option value="lakhs">Lakhs</option>
                  <option value="millions">Millions</option>
                  <option value="crores">Crores</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="statement-scope"
                  className="mb-2 block text-sm font-medium"
                >
                  Statement Scope
                </label>
                <select
                  id="statement-scope"
                  value={statementScope}
                  onChange={(event) => setStatementScope(event.target.value)}
                  className={inputClass}
                >
                  <option value="unknown">Unknown</option>
                  <option value="consolidated">Consolidated</option>
                  <option value="standalone">Standalone</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {fields.map((field) => (
                <div key={field.key}>
                  <label
                    htmlFor={field.key}
                    className="mb-2 block text-sm font-medium"
                  >
                    {field.label} ({currency})
                  </label>
                  <input
                    id={field.key}
                    type="number"
                    min="0"
                    step="any"
                    inputMode="decimal"
                    value={values[field.key]}
                    onChange={(event) =>
                      setValues((previous) => ({
                        ...previous,
                        [field.key]: event.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className={inputClass}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white hover:bg-[#2e4699] disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Save size={17} />
                )}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Save Record"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 p-5 dark:border-slate-800 sm:px-6">
          <h2 className="font-bold">Saved financial records</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {records.length} {records.length === 1 ? "record" : "records"}{" "}
            available
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 px-6 py-14 text-sm text-slate-500">
            <LoaderCircle size={20} className="animate-spin" />
            Loading records...
          </div>
        ) : records.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
              <TrendingUp size={26} />
            </div>
            <h3 className="mt-4 font-semibold">No financial records yet</h3>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              Add a fiscal-year record to begin tracking this company’s
              financial performance.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {records.map((record) => (
              <div key={record.id} className="p-5 sm:px-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="font-semibold">
                      Fiscal Year {record.fiscal_year}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {record.currency} · {record.amount_unit} ·{" "}
                      {record.statement_scope === "unknown"
                        ? "Scope unknown"
                        : record.statement_scope}
                    </p>
                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      Revenue:{" "}
                      {formatAmount(
                        record.revenue,
                        record.currency,
                        record.amount_unit,
                      )}{" "}
                      · Net Profit:{" "}
                      {formatAmount(
                        record.net_profit,
                        record.currency,
                        record.amount_unit,
                      )}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(record)}
                      disabled={saving || deletingId !== null}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(record)}
                      disabled={saving || deletingId !== null}
                      className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
                    >
                      {deletingId === record.id ? (
                        <LoaderCircle size={15} className="animate-spin" />
                      ) : (
                        <Trash2 size={15} />
                      )}
                      Delete
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ["Expenses", record.expenses],
                    ["Total Assets", record.total_assets],
                    ["Total Liabilities", record.total_liabilities],
                    ["Operating Cash Flow", record.operating_cash_flow],
                  ].map(([label, amount]) => (
                    <div
                      key={String(label)}
                      className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950"
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {label}
                      </p>
                      <p className="mt-1 text-sm font-semibold">
                        {formatAmount(
                          amount as number | null,
                          record.currency,
                          record.amount_unit,
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

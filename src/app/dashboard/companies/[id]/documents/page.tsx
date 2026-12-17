"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Copy,
  Eye,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/* -------------------------------------------------------
   TYPES
------------------------------------------------------- */

type Company = {
  id: string;
  name: string;
};

type DocumentRecord = {
  id: string;
  company_id: string;
  file_name: string;
  file_type: string;
  file_size: number | null;
  storage_path: string;
  status: "uploaded" | "processing" | "processed" | "failed";
  uploaded_at: string;
};

type ExtractionData = {
  documentId: string;
  fileName: string;
  status: string;
  extractedText: string;
  pageCount: number;
  characterCount: number;
  createdAt: string;
};

type FinancialValue = {
  value: number | null;
  source_text: string | null;
  page_number: number | null;
  status: "reported" | "not_found" | "ambiguous";
};

type FinancialYear = {
  fiscal_year: number;
  currency: "INR" | "USD" | "EUR" | "GBP" | "unknown";
  revenue: FinancialValue;
  expenses: FinancialValue;
  net_profit: FinancialValue;
  total_assets: FinancialValue;
  total_liabilities: FinancialValue;
  current_assets: FinancialValue;
  current_liabilities: FinancialValue;
  total_debt: FinancialValue;
  operating_cash_flow: FinancialValue;
};

type FinancialExtraction = {
  document_type: string;
  company_name: string | null;
  reporting_period: string | null;
  statement_scope: "consolidated" | "standalone" | "unknown";
  accounting_framework: string;
  amount_unit:
    | "rupees"
    | "thousands"
    | "lakhs"
    | "millions"
    | "crores"
    | "unknown";
  extraction_notes: string[];
  financial_years: FinancialYear[];
};

type AIReviewData = {
  documentId: string;
  fileName: string;
  extraction: FinancialExtraction;
};

const BUCKET_NAME = "financial-documents";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  "application/pdf",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
];

const FINANCIAL_METRICS: {
  key: keyof Omit<FinancialYear, "fiscal_year" | "currency">;
  label: string;
}[] = [
  { key: "revenue", label: "Revenue" },
  { key: "expenses", label: "Expenses" },
  { key: "net_profit", label: "Net Profit" },
  { key: "total_assets", label: "Total Assets" },
  { key: "total_liabilities", label: "Total Liabilities" },
  { key: "current_assets", label: "Current Assets" },
  { key: "current_liabilities", label: "Current Liabilities" },
  { key: "total_debt", label: "Total Debt" },
  { key: "operating_cash_flow", label: "Operating Cash Flow" },
];

/* -------------------------------------------------------
   HELPERS
------------------------------------------------------- */

function formatFileSize(bytes: number | null) {
  if (bytes == null) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getFileIcon(fileType: string) {
  if (
    fileType.includes("spreadsheet") ||
    fileType.includes("excel") ||
    fileType === "text/csv"
  ) {
    return FileSpreadsheet;
  }

  return FileText;
}

function formatExtractedValue(value: number | null) {
  if (value === null) return "Not available";

  return value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}

/* -------------------------------------------------------
   PAGE
------------------------------------------------------- */

export default function CompanyDocumentsPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const router = useRouter();
  const supabase = createClient();

  const [company, setCompany] = useState<Company | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // Existing PDF text viewer state.
  const [viewingDocument, setViewingDocument] = useState<ExtractionData | null>(
    null,
  );
  const [viewLoadingId, setViewLoadingId] = useState<string | null>(null);
  const [viewError, setViewError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  // AI extraction and review state.
  const [aiExtractingId, setAiExtractingId] = useState<string | null>(null);
  const [aiReview, setAiReview] = useState<AIReviewData | null>(null);

  // AI-approved financial record saving state.
  const [selectedAIYears, setSelectedAIYears] = useState<number[]>([]);
  const [aiYearSettings, setAIYearSettings] = useState<
    Record<
      number,
      {
        currency: string;
        amount_unit: string;
        statement_scope: string;
      }
    >
  >({});
  const [savingAIRecords, setSavingAIRecords] = useState(false);
  const [aiSaveError, setAiSaveError] = useState("");
  const [aiSaveSuccess, setAiSaveSuccess] = useState("");

  /* -------------------------------------------------------
     LOAD COMPANY AND DOCUMENTS
  ------------------------------------------------------- */

  const loadPageData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in to view company documents.");
      }

      const { data: companyData, error: companyError } = await supabase
        .from("companies")
        .select("id, name")
        .eq("id", companyId)
        .eq("user_id", user.id)
        .single();

      if (companyError) throw companyError;

      setCompany(companyData);

      const { data: documentData, error: documentError } = await supabase
        .from("documents")
        .select(
          "id, company_id, file_name, file_type, file_size, storage_path, status, uploaded_at",
        )
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .order("uploaded_at", { ascending: false });

      if (documentError) throw documentError;

      setDocuments((documentData ?? []) as DocumentRecord[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load company documents.",
      );
    } finally {
      setLoading(false);
    }
  }, [companyId, supabase]);

  useEffect(() => {
    void loadPageData();
  }, [loadPageData]);

  /* -------------------------------------------------------
     UPLOAD DOCUMENTS
  ------------------------------------------------------- */

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);

    setMessage("");
    setError("");

    if (!files.length) return;

    setUploading(true);

    let uploadedCount = 0;
    let processedPdfCount = 0;
    const extractionFailures: string[] = [];

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please log in again.");
      }

      for (const file of files) {
        if (file.size === 0 || file.size > MAX_FILE_SIZE) {
          throw new Error(`${file.name} must be between 1 byte and 10 MB.`);
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
          throw new Error(
            `${file.name} is not a supported file type. Upload PDF, CSV, XLS, or XLSX files.`,
          );
        }

        const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${user.id}/${companyId}/${crypto.randomUUID()}-${safeFileName}`;

        const { error: storageError } = await supabase.storage
          .from(BUCKET_NAME)
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (storageError) throw storageError;

        const { data: document, error: databaseError } = await supabase
          .from("documents")
          .insert({
            user_id: user.id,
            company_id: companyId,
            file_name: file.name,
            file_type: file.type,
            file_size: file.size,
            storage_path: storagePath,
            status: "uploaded",
          })
          .select("id")
          .single();

        if (databaseError || !document) {
          await supabase.storage.from(BUCKET_NAME).remove([storagePath]);

          throw databaseError ?? new Error("Could not save document metadata.");
        }

        uploadedCount++;

        if (file.type === "application/pdf") {
          try {
            const response = await fetch("/api/documents/extract", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                documentId: document.id,
              }),
            });

            const result = await response.json().catch(() => null);

            if (!response.ok) {
              extractionFailures.push(
                `${file.name}: ${result?.error ?? "PDF extraction failed."}`,
              );
            } else {
              processedPdfCount++;
            }
          } catch {
            extractionFailures.push(
              `${file.name}: Could not connect to the PDF extraction API. Check your server.`,
            );
          }
        }
      }

      await loadPageData();

      if (uploadedCount > 0) {
        setMessage(
          `${uploadedCount} document(s) uploaded successfully. ${
            processedPdfCount > 0
              ? `${processedPdfCount} PDF(s) processed successfully.`
              : ""
          }`,
        );
      }

      if (extractionFailures.length > 0) {
        setError(
          `Some PDFs could not be processed:\n${extractionFailures.join("\n")}`,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document upload failed.");
      await loadPageData();
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  /* -------------------------------------------------------
     DELETE DOCUMENT
  ------------------------------------------------------- */

  async function handleDelete(document: DocumentRecord) {
    const confirmed = window.confirm(
      `Delete "${document.file_name}"? This will remove the stored file and its metadata.`,
    );

    if (!confirmed) return;

    setMessage("");
    setError("");
    setDeletingId(document.id);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Please log in again before deleting documents.");
      }

      const { data: ownedDocument, error: lookupError } = await supabase
        .from("documents")
        .select("id, storage_path")
        .eq("id", document.id)
        .eq("company_id", companyId)
        .eq("user_id", user.id)
        .single();

      if (lookupError || !ownedDocument) {
        throw new Error("Document not found or you do not have permission.");
      }

      const { error: storageError } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([ownedDocument.storage_path]);

      if (storageError) throw storageError;

      const { error: databaseError } = await supabase
        .from("documents")
        .delete()
        .eq("id", ownedDocument.id)
        .eq("company_id", companyId)
        .eq("user_id", user.id);

      if (databaseError) {
        throw new Error(
          "The file was removed from Storage, but its database record could not be deleted. Refresh and check the record.",
        );
      }

      setMessage("Document deleted successfully.");
      await loadPageData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete the document.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  /* -------------------------------------------------------
     RETRY PDF EXTRACTION
  ------------------------------------------------------- */

  async function handleRetryExtraction(document: DocumentRecord) {
    setMessage("");
    setError("");
    setRetryingId(document.id);

    try {
      const response = await fetch("/api/documents/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: document.id,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.error ?? "PDF extraction failed. Please try again.",
        );
      }

      setMessage(`PDF text extraction completed for "${document.file_name}".`);
      await loadPageData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not retry PDF extraction.",
      );
      await loadPageData();
    } finally {
      setRetryingId(null);
    }
  }

  /* -------------------------------------------------------
     VIEW EXTRACTED PDF TEXT
  ------------------------------------------------------- */

  async function handleViewText(document: DocumentRecord) {
    setViewError("");
    setCopyMessage("");
    setViewingDocument(null);
    setViewLoadingId(document.id);

    try {
      const response = await fetch(
        `/api/documents/extract?documentId=${encodeURIComponent(document.id)}`,
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Could not retrieve extracted document text.",
        );
      }

      setViewingDocument(result as ExtractionData);
    } catch (err) {
      setViewError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading extracted text.",
      );
    } finally {
      setViewLoadingId(null);
    }
  }

  async function handleCopyText() {
    if (!viewingDocument) return;

    try {
      await navigator.clipboard.writeText(viewingDocument.extractedText);
      setCopyMessage("Text copied successfully!");
    } catch {
      setCopyMessage("Could not copy text. Please try again.");
    }
  }

  /* -------------------------------------------------------
     AI FINANCIAL EXTRACTION
  ------------------------------------------------------- */

  async function handleAIExtract(document: DocumentRecord) {
    setMessage("");
    setError("");
    setAiReview(null);
    setViewingDocument(null);
    setAiExtractingId(document.id);

    try {
      const response = await fetch("/api/ai/extract-financials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: document.id,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success || !result?.extraction) {
        throw new Error(
          result?.error ??
            result?.message ??
            "AI financial extraction failed. Please try again.",
        );
      }

      const extraction = result.extraction as FinancialExtraction;

      setAiReview({
        documentId: document.id,
        fileName: document.file_name,
        extraction,
      });

      // Select the extracted fiscal years for review.
      setSelectedAIYears(
        extraction.financial_years.map((year) => year.fiscal_year),
      );

      // Initialize editable metadata for each fiscal year.
      setAIYearSettings(
        Object.fromEntries(
          extraction.financial_years.map((year) => [
            year.fiscal_year,
            {
              currency: year.currency,
              amount_unit: extraction.amount_unit,
              statement_scope: extraction.statement_scope,
            },
          ]),
        ),
      );

      setAiSaveError("");
      setAiSaveSuccess("");

      setMessage(
        "AI extraction completed. Review the extracted financial information before saving it.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not extract financial information.",
      );
    } finally {
      setAiExtractingId(null);
    }
  }

  /* -------------------------------------------------------
     SAVE AI-APPROVED FINANCIAL RECORDS
  ------------------------------------------------------- */

  async function handleSaveAIRecords() {
    if (!aiReview) return;

    setAiSaveError("");
    setAiSaveSuccess("");

    if (selectedAIYears.length === 0) {
      setAiSaveError("Please select at least one fiscal year to save.");
      return;
    }

    const selectedYears = aiReview.extraction.financial_years.filter((year) =>
      selectedAIYears.includes(year.fiscal_year),
    );

    const records = [];

    for (const year of selectedYears) {
      const settings = aiYearSettings[year.fiscal_year];

      if (!settings) {
        setAiSaveError(`Settings are missing for FY${year.fiscal_year}.`);
        return;
      }

      if (!["INR", "USD", "EUR", "GBP"].includes(settings.currency)) {
        setAiSaveError(
          `Please select a valid currency for FY${year.fiscal_year}.`,
        );
        return;
      }

      if (
        !["rupees", "thousands", "lakhs", "millions", "crores"].includes(
          settings.amount_unit,
        )
      ) {
        setAiSaveError(
          `Please select a valid amount unit for FY${year.fiscal_year}.`,
        );
        return;
      }

      records.push({
        fiscal_year: year.fiscal_year,
        currency: settings.currency,
        amount_unit: settings.amount_unit,
        statement_scope: settings.statement_scope,
        revenue: year.revenue.value,
        expenses: year.expenses.value,
        net_profit: year.net_profit.value,
        total_assets: year.total_assets.value,
        total_liabilities: year.total_liabilities.value,
        current_assets: year.current_assets.value,
        current_liabilities: year.current_liabilities.value,
        total_debt: year.total_debt.value,
        operating_cash_flow: year.operating_cash_flow.value,
      });
    }

    setSavingAIRecords(true);

    try {
      const response = await fetch("/api/ai/save-financials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documentId: aiReview.documentId,
          records,
        }),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        throw new Error(
          result?.error ?? "Could not save the approved financial records.",
        );
      }

      setAiSaveSuccess(
        result.message ?? "Financial records saved successfully.",
      );

      // Remove the saved years from the selection.
      setSelectedAIYears((current) =>
        current.filter(
          (year) => !selectedYears.some((saved) => saved.fiscal_year === year),
        ),
      );
    } catch (err) {
      setAiSaveError(
        err instanceof Error
          ? err.message
          : "Could not save the approved financial records.",
      );
    } finally {
      setSavingAIRecords(false);
    }
  }

  /* -------------------------------------------------------
     LOADING AND ERROR STATES
  ------------------------------------------------------- */

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Loading company documents...
        </div>
      </main>
    );
  }

  if (error && !company) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="mb-4 text-sm text-destructive">{error}</p>
        <button
          onClick={() => void loadPageData()}
          className="rounded-lg border px-4 py-2 text-sm font-medium"
        >
          Try again
        </button>
      </main>
    );
  }

  if (!company) return null;

  /* -------------------------------------------------------
     PAGE UI
  ------------------------------------------------------- */

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <Link
        href={`/dashboard/companies/${companyId}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Company
      </Link>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Documents</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Financial documents for {company.name}
          </p>
        </div>

        <label
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground ${
            uploading ? "cursor-not-allowed opacity-60" : ""
          }`}
        >
          {uploading ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {uploading ? "Uploading..." : "Upload documents"}
          <input
            type="file"
            className="hidden"
            accept=".pdf,.csv,.xls,.xlsx"
            multiple
            disabled={uploading}
            onChange={handleUpload}
          />
        </label>
      </div>

      <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
        Supported formats: PDF, CSV, XLS, and XLSX. Maximum file size: 10 MB per
        file.
      </div>

      {message && (
        <div
          role="status"
          className="whitespace-pre-line rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300"
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="whitespace-pre-line rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      {viewError && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {viewError}
        </div>
      )}

      {/* ---------------------------------------------------
          UPLOADED DOCUMENTS
      --------------------------------------------------- */}

      <section className="overflow-hidden rounded-xl border bg-card">
        <div className="flex items-center justify-between border-b p-4">
          <div>
            <h2 className="font-semibold">Uploaded files</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {documents.length}{" "}
              {documents.length === 1 ? "document" : "documents"}
            </p>
          </div>

          <button
            onClick={() => void loadPageData()}
            className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
          >
            Refresh
          </button>
        </div>

        {documents.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <div className="mb-4 rounded-full bg-muted p-4">
              <FileText className="h-8 w-8 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">No documents yet</h3>

            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Upload a financial statement, spreadsheet, or CSV file to get
              started.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {documents.map((document) => {
              const Icon = getFileIcon(document.file_type);
              const isProcessedPdf =
                document.file_type === "application/pdf" &&
                document.status === "processed";

              return (
                <div
                  key={document.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-lg bg-muted p-3">
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0">
                      <p className="break-all font-medium">
                        {document.file_name}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatFileSize(document.file_size)} ·{" "}
                        {new Date(document.uploaded_at).toLocaleDateString()} ·{" "}
                        {document.status}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                    {document.file_type === "application/pdf" &&
                      document.status === "failed" && (
                        <button
                          type="button"
                          onClick={() => void handleRetryExtraction(document)}
                          disabled={retryingId !== null || deletingId !== null}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-500/40 px-3 py-2 text-sm font-medium text-amber-700 hover:bg-amber-500/10 disabled:cursor-not-allowed disabled:opacity-50 dark:text-amber-300"
                        >
                          {retryingId === document.id ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                          ) : (
                            <LoaderCircle className="h-4 w-4" />
                          )}
                          {retryingId === document.id
                            ? "Retrying..."
                            : "Retry Extraction"}
                        </button>
                      )}
                    {isProcessedPdf && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleViewText(document)}
                          disabled={
                            viewLoadingId === document.id ||
                            aiExtractingId === document.id
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
                        >
                          {viewLoadingId === document.id ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                          View Text
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleAIExtract(document)}
                          disabled={
                            aiExtractingId !== null ||
                            viewLoadingId === document.id
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3a56b5] px-3 py-2 text-sm font-medium text-white hover:bg-[#2f4798] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {aiExtractingId === document.id ? (
                            <LoaderCircle className="h-4 w-4 animate-spin" />
                          ) : (
                            <Sparkles className="h-4 w-4" />
                          )}
                          {aiExtractingId === document.id
                            ? "Analyzing..."
                            : "AI Extract"}
                        </button>
                      </>
                    )}

                    {[
                      "text/csv",
                      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                      "application/vnd.ms-excel",
                    ].includes(document.file_type) && (
                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/dashboard/companies/${companyId}/financial-records?documentId=${encodeURIComponent(document.id)}`,
                          )
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#3a56b5]/30 px-3 py-2 text-sm font-medium text-[#3a56b5] hover:bg-[#3a56b5]/10 dark:text-blue-300"
                      >
                        <FileSpreadsheet className="h-4 w-4" />
                        Import to Financial Records
                      </button>
                    )}

                    <button
                      onClick={() => void handleDelete(document)}
                      disabled={deletingId === document.id}
                      className="inline-flex items-center justify-center gap-2 rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
                    >
                      {deletingId === document.id ? (
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ---------------------------------------------------
          EXTRACTED DOCUMENT TEXT VIEWER
      --------------------------------------------------- */}

      {viewingDocument && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setViewingDocument(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="document-viewer-title"
            className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border bg-card shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b p-5">
              <div className="min-w-0">
                <h2
                  id="document-viewer-title"
                  className="text-lg font-semibold"
                >
                  Extracted Document Text
                </h2>

                <p className="mt-1 break-all text-sm text-muted-foreground">
                  {viewingDocument.fileName}
                </p>

                <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  <span>
                    {viewingDocument.pageCount}{" "}
                    {viewingDocument.pageCount === 1 ? "Page" : "Pages"}
                  </span>

                  <span>
                    {viewingDocument.characterCount.toLocaleString()} Characters
                  </span>
                </div>
              </div>

              <button
                onClick={() => setViewingDocument(null)}
                className="rounded-lg p-2 hover:bg-muted"
                aria-label="Close document viewer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-7 text-foreground">
                {viewingDocument.extractedText}
              </pre>
            </div>

            <div className="flex flex-col-reverse justify-between gap-3 border-t p-4 sm:flex-row sm:items-center">
              <div className="text-sm text-muted-foreground">{copyMessage}</div>

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setViewingDocument(null)}
                  className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted"
                >
                  Close
                </button>

                <button
                  onClick={() => void handleCopyText()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                >
                  <Copy className="h-4 w-4" />
                  Copy Text
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------------------------------
          AI FINANCIAL EXTRACTION REVIEW
      --------------------------------------------------- */}

      {aiReview && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-3 sm:p-5"
          onClick={() => setAiReview(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ai-review-title"
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Review header */}

            <div className="flex items-start justify-between gap-4 border-b p-5 sm:p-6">
              <div className="min-w-0">
                <div className="mb-2 flex items-center gap-2 text-[#3a56b5] dark:text-blue-300">
                  <Sparkles className="h-5 w-5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    AI Financial Extraction
                  </span>
                </div>

                <h2
                  id="ai-review-title"
                  className="text-xl font-bold tracking-tight"
                >
                  Review Extracted Financial Data
                </h2>

                <p className="mt-1 break-all text-sm text-muted-foreground">
                  {aiReview.fileName}
                </p>
              </div>

              <button
                onClick={() => setAiReview(null)}
                className="shrink-0 rounded-lg p-2 hover:bg-muted"
                aria-label="Close AI extraction review"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Review content */}

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Please verify these results</p>
                <p className="mt-1 leading-6">
                  AI-extracted information may contain errors. Check the
                  reported values against the original PDF before approving
                  them. Nothing has been saved to Financial Records yet.
                </p>
              </div>

              {/* Document metadata */}

              <section>
                <h3 className="mb-3 font-semibold">Document Information</h3>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">
                      Detected Company
                    </p>
                    <p className="mt-1 break-words font-semibold">
                      {aiReview.extraction.company_name || "Not identified"}
                    </p>
                  </div>

                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">
                      Reporting Period
                    </p>
                    <p className="mt-1 font-semibold">
                      {aiReview.extraction.reporting_period || "Not identified"}
                    </p>
                  </div>

                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">
                      Document Type
                    </p>
                    <p className="mt-1 font-semibold">
                      {aiReview.extraction.document_type.replaceAll("_", " ")}
                    </p>
                  </div>

                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">
                      Statement Scope
                    </p>
                    <p className="mt-1 font-semibold capitalize">
                      {aiReview.extraction.statement_scope}
                    </p>
                  </div>

                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">Amount Unit</p>
                    <p className="mt-1 font-semibold capitalize">
                      {aiReview.extraction.amount_unit}
                    </p>
                  </div>

                  <div className="rounded-xl border p-4">
                    <p className="text-xs text-muted-foreground">
                      Accounting Framework
                    </p>
                    <p className="mt-1 font-semibold">
                      {aiReview.extraction.accounting_framework.replaceAll(
                        "_",
                        " ",
                      )}
                    </p>
                  </div>
                </div>
              </section>

              {/* Financial year results */}

              <section>
                <div className="mb-3">
                  <h3 className="font-semibold">Extracted Financial Figures</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Review each fiscal year and its source evidence.
                  </p>
                </div>

                {aiReview.extraction.financial_years.length === 0 ? (
                  <div className="rounded-xl border p-5 text-sm text-muted-foreground">
                    No financial years were identified in this document.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {aiReview.extraction.financial_years.map((year) => (
                      <div
                        key={year.fiscal_year}
                        className="overflow-hidden rounded-xl border"
                      >
                        <div className="space-y-4 border-b bg-muted/40 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <input
                                type="checkbox"
                                checked={selectedAIYears.includes(
                                  year.fiscal_year,
                                )}
                                onChange={(event) => {
                                  setSelectedAIYears((current) =>
                                    event.target.checked
                                      ? [...current, year.fiscal_year]
                                      : current.filter(
                                          (item) => item !== year.fiscal_year,
                                        ),
                                  );
                                  setAiSaveError("");
                                  setAiSaveSuccess("");
                                }}
                                className="h-4 w-4 accent-[#3a56b5]"
                                aria-label={`Select FY${year.fiscal_year} for saving`}
                              />

                              <div>
                                <h4 className="font-bold">
                                  Fiscal Year {year.fiscal_year}
                                </h4>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  Select this year to approve its financial
                                  figures.
                                </p>
                              </div>
                            </div>

                            <span className="rounded-lg bg-background px-3 py-1.5 text-xs font-semibold">
                              {selectedAIYears.includes(year.fiscal_year)
                                ? "Selected for saving"
                                : "Not selected"}
                            </span>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-3">
                            <label className="space-y-1.5 text-sm">
                              <span className="font-medium">Currency</span>
                              <select
                                value={
                                  aiYearSettings[year.fiscal_year]?.currency ??
                                  year.currency
                                }
                                onChange={(event) => {
                                  setAIYearSettings((current) => ({
                                    ...current,
                                    [year.fiscal_year]: {
                                      ...current[year.fiscal_year],
                                      currency: event.target.value,
                                    },
                                  }));
                                  setAiSaveError("");
                                }}
                                className="w-full rounded-lg border bg-background px-3 py-2"
                              >
                                <option value="unknown">Select currency</option>
                                <option value="INR">INR</option>
                                <option value="USD">USD</option>
                                <option value="EUR">EUR</option>
                                <option value="GBP">GBP</option>
                              </select>
                            </label>

                            <label className="space-y-1.5 text-sm">
                              <span className="font-medium">Amount Unit</span>
                              <select
                                value={
                                  aiYearSettings[year.fiscal_year]
                                    ?.amount_unit ??
                                  aiReview.extraction.amount_unit
                                }
                                onChange={(event) => {
                                  setAIYearSettings((current) => ({
                                    ...current,
                                    [year.fiscal_year]: {
                                      ...current[year.fiscal_year],
                                      amount_unit: event.target.value,
                                    },
                                  }));
                                  setAiSaveError("");
                                }}
                                className="w-full rounded-lg border bg-background px-3 py-2"
                              >
                                <option value="unknown">Select unit</option>
                                <option value="rupees">Rupees</option>
                                <option value="thousands">Thousands</option>
                                <option value="lakhs">Lakhs</option>
                                <option value="millions">Millions</option>
                                <option value="crores">Crores</option>
                              </select>
                            </label>

                            <label className="space-y-1.5 text-sm">
                              <span className="font-medium">
                                Statement Scope
                              </span>
                              <select
                                value={
                                  aiYearSettings[year.fiscal_year]
                                    ?.statement_scope ??
                                  aiReview.extraction.statement_scope
                                }
                                onChange={(event) => {
                                  setAIYearSettings((current) => ({
                                    ...current,
                                    [year.fiscal_year]: {
                                      ...current[year.fiscal_year],
                                      statement_scope: event.target.value,
                                    },
                                  }));
                                  setAiSaveError("");
                                }}
                                className="w-full rounded-lg border bg-background px-3 py-2 capitalize"
                              >
                                <option value="unknown">Unknown</option>
                                <option value="consolidated">
                                  Consolidated
                                </option>
                                <option value="standalone">Standalone</option>
                              </select>
                            </label>
                          </div>
                        </div>

                        <div className="divide-y">
                          {FINANCIAL_METRICS.map((metric) => {
                            const financialValue = year[metric.key];

                            return (
                              <div
                                key={metric.key}
                                className="grid gap-2 p-4 sm:grid-cols-[1fr_1fr] sm:items-start"
                              >
                                <div>
                                  <p className="text-sm font-medium">
                                    {metric.label}
                                  </p>

                                  <p className="mt-1 text-lg font-semibold">
                                    {formatExtractedValue(financialValue.value)}
                                  </p>

                                  <span
                                    className={`mt-2 inline-flex rounded-md px-2 py-1 text-[11px] font-semibold ${
                                      financialValue.status === "reported"
                                        ? "bg-green-500/10 text-green-700 dark:text-green-300"
                                        : financialValue.status === "ambiguous"
                                          ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
                                          : "bg-slate-500/10 text-slate-600 dark:text-slate-300"
                                    }`}
                                  >
                                    {financialValue.status.replaceAll("_", " ")}
                                  </span>
                                </div>

                                <div className="min-w-0 rounded-lg bg-muted/40 p-3">
                                  <p className="text-xs font-semibold text-muted-foreground">
                                    Source Evidence
                                  </p>

                                  <p className="mt-1 break-words text-sm leading-6">
                                    {financialValue.source_text ||
                                      "No source text available."}
                                  </p>

                                  <p className="mt-2 text-xs text-muted-foreground">
                                    PDF Page:{" "}
                                    {financialValue.page_number ??
                                      "Not available"}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Extraction notes */}

              <section>
                <h3 className="mb-3 font-semibold">AI Extraction Notes</h3>

                {aiReview.extraction.extraction_notes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No additional extraction notes.
                  </p>
                ) : (
                  <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
                    {aiReview.extraction.extraction_notes.map((note, index) => (
                      <li key={index}>{note}</li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Review footer */}

            <div className="space-y-3 border-t p-4 sm:p-5">
              {aiSaveError && (
                <div
                  role="alert"
                  className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {aiSaveError}
                </div>
              )}

              {aiSaveSuccess && (
                <div
                  role="status"
                  className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300"
                >
                  {aiSaveSuccess}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-5 text-muted-foreground">
                  Review the source evidence and select the fiscal years you
                  approve. Only selected years will be saved.
                </p>

                <div className="flex flex-col-reverse gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setAiReview(null)}
                    disabled={savingAIRecords}
                    className="rounded-lg border px-5 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50"
                  >
                    Close Review
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleSaveAIRecords()}
                    disabled={
                      savingAIRecords ||
                      selectedAIYears.length === 0 ||
                      aiReview.extraction.financial_years.length === 0
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#3a56b5] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#2f4798] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingAIRecords ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : null}
                    {savingAIRecords
                      ? "Saving Records..."
                      : "Save Approved Records"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

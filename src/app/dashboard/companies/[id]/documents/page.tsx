"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  Trash2,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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

const BUCKET_NAME = "financial-documents";
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  "application/pdf",
  "text/csv",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-excel",
];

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

export default function CompanyDocumentsPage() {
  const params = useParams<{ id: string }>();
  const companyId = params.id;
  const supabase = createClient();

  const [company, setCompany] = useState<Company | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

  async function handleUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);

    setMessage("");
    setError("");

    if (!files.length) return;

    setUploading(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please log in again.");
      }

      for (const file of files) {
        if (file.size > MAX_FILE_SIZE) {
          throw new Error(`${file.name} exceeds the 10 MB limit.`);
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
          throw new Error(
            `${file.name} is not a supported file type. Upload PDF, CSV, XLS, or XLSX files.`,
          );
        }

        // The first folder must be the authenticated user's ID.
        const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${user.id}/${companyId}/${crypto.randomUUID()}-${safeFileName}`;

        const { error: storageError } = await supabase.storage
          .from(BUCKET_NAME)
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
          });

        if (storageError) throw storageError;

        const { error: databaseError } = await supabase
          .from("documents")
          .insert({
            user_id: user.id,
            company_id: companyId,
            file_name: file.name,
            file_type: file.type,
            file_size: file.size,
            storage_path: storagePath,
            status: "uploaded",
          });

        if (databaseError) {
          // Roll back the uploaded file if metadata saving fails.
          await supabase.storage.from(BUCKET_NAME).remove([storagePath]);
          throw databaseError;
        }
      }

      setMessage(
        files.length === 1
          ? "Document uploaded successfully."
          : `${files.length} documents uploaded successfully.`,
      );

      await loadPageData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Document upload failed.");
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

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

      // Verify ownership before deleting either resource.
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
          className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700 dark:text-green-300"
        >
          {message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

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

                  <button
                    onClick={() => void handleDelete(document)}
                    disabled={deletingId === document.id}
                    className="inline-flex items-center justify-center gap-2 self-start rounded-lg border border-destructive/30 px-3 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50 sm:self-center"
                  >
                    {deletingId === document.id ? (
                      <LoaderCircle className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

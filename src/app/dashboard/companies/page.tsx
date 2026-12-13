"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  LoaderCircle,
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  Save,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Company = {
  id: string;
  name: string;
  industry: string | null;
  description: string | null;
  created_at: string;
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#3a56b5] focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-950 dark:focus:ring-blue-950";

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [description, setDescription] = useState("");

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Your session could not be verified. Please sign in again.");
        return;
      }

      const { data, error: queryError } = await supabase
        .from("companies")
        .select("id, name, industry, description, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (queryError) throw queryError;

      setCompanies((data ?? []) as Company[]);
    } catch (err) {
      console.error("Error loading companies:", err);
      setError("Unable to load companies. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCompanies();
  }, [loadCompanies]);

  function resetForm() {
    setName("");
    setIndustry("");
    setDescription("");
    setEditingId(null);
    setFormOpen(false);
  }

  function startEditing(company: Company) {
    setError("");
    setSuccess("");
    setEditingId(company.id);
    setName(company.name);
    setIndustry(company.industry ?? "");
    setDescription(company.description ?? "");
    setFormOpen(true);
  }

  async function handleSaveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Please enter a company name.");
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
        setError("Your session has expired. Please sign in again.");
        return;
      }

      const values = {
        name: trimmedName,
        industry: industry.trim() || null,
        description: description.trim() || null,
      };

      if (editingId) {
        const { data, error: updateError } = await supabase
          .from("companies")
          .update(values)
          .eq("id", editingId)
          .eq("user_id", user.id)
          .select("id");

        if (updateError) throw updateError;

        if (!data || data.length === 0) {
          throw new Error("No company was updated. Check your permissions.");
        }

        setSuccess("Company updated successfully.");
      } else {
        const { error: insertError } = await supabase.from("companies").insert({
          user_id: user.id,
          ...values,
        });

        if (insertError) throw insertError;

        setSuccess("Company added successfully.");
      }

      resetForm();
      await loadCompanies();
    } catch (err) {
      console.error("Error saving company:", err);
      setError(
        err instanceof Error && err.message.startsWith("No company")
          ? err.message
          : "Unable to save the company. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCompany(company: Company) {
    const confirmed = window.confirm(
      `Delete "${company.name}"?\n\nThis cannot be undone. Related documents, financial records, risk assessments, and reports may also be deleted because of the database cascade rules.`,
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setDeletingId(company.id);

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

      const { data, error: deleteError } = await supabase
        .from("companies")
        .delete()
        .eq("id", company.id)
        .eq("user_id", user.id)
        .select("id");

      if (deleteError) throw deleteError;

      if (!data || data.length === 0) {
        throw new Error("No company was deleted. Check your permissions.");
      }

      if (editingId === company.id) resetForm();

      setSuccess(`"${company.name}" was deleted.`);
      await loadCompanies();
    } catch (err) {
      console.error("Error deleting company:", err);
      setError(
        err instanceof Error && err.message.startsWith("No company")
          ? err.message
          : "Unable to delete the company. Please try again.",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const filteredCompanies = companies.filter((company) => {
    const term = search.toLowerCase().trim();

    return (
      company.name.toLowerCase().includes(term) ||
      (company.industry ?? "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="mx-auto max-w-7xl space-y-8 text-slate-900 dark:text-slate-100">
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <Link
            href="/dashboard"
            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#3a56b5] dark:text-slate-400 dark:hover:text-blue-400"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Companies
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Manage companies for your financial due-diligence workspace.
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
              setName("");
              setIndustry("");
              setDescription("");
              setFormOpen(true);
            }
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2e4699]"
        >
          {formOpen && !editingId ? <X size={18} /> : <Plus size={18} />}
          {formOpen && !editingId ? "Close Form" : "Add Company"}
        </button>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {success}
        </div>
      )}

      {formOpen && (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6">
          <h2 className="text-lg font-bold">
            {editingId ? "Edit company" : "Add a new company"}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Enter the company details below.
          </p>

          <form onSubmit={handleSaveCompany} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="company-name"
                className="mb-2 block text-sm font-medium"
              >
                Company name <span className="text-rose-500">*</span>
              </label>
              <input
                id="company-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                maxLength={200}
                placeholder="e.g. Acme Industries Ltd."
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="company-industry"
                className="mb-2 block text-sm font-medium"
              >
                Industry
              </label>
              <input
                id="company-industry"
                value={industry}
                onChange={(event) => setIndustry(event.target.value)}
                maxLength={150}
                placeholder="e.g. Manufacturing, Technology, Retail"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="company-description"
                className="mb-2 block text-sm font-medium"
              >
                Description
              </label>
              <textarea
                id="company-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={2000}
                rows={3}
                placeholder="Optional notes about the company"
                className={`${inputClass} resize-y`}
              />
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={resetForm}
                disabled={saving}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2e4699] disabled:cursor-not-allowed disabled:opacity-60"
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
                    : "Save Company"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="font-bold">Your companies</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {companies.length}{" "}
              {companies.length === 1 ? "company" : "companies"} registered
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search companies..."
              aria-label="Search companies"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-[#3a56b5] dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-3 px-6 py-16 text-sm text-slate-500 dark:text-slate-400">
            <LoaderCircle size={20} className="animate-spin" />
            Loading companies...
          </div>
        ) : filteredCompanies.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
              <Building2 size={27} />
            </div>

            <h3 className="mt-4 font-semibold">
              {companies.length === 0
                ? "No companies added yet"
                : "No matching companies"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
              {companies.length === 0
                ? "Add your first company to start organizing financial documents and analyses."
                : "Try a different company name or industry."}
            </p>

            {companies.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setSuccess("");
                  setFormOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#3a56b5] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#2e4699]"
              >
                <Plus size={17} />
                Add your first company
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredCompanies.map((company) => (
              <div
                key={company.id}
                className="flex flex-col gap-4 px-5 py-5 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center sm:px-6"
              >
                <Link
                  href={`/dashboard/companies/${company.id}`}
                  className="flex min-w-0 flex-1 items-start gap-4 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#3a56b5]"
                  aria-label={`Open ${company.name}`}
                >
                  <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#3a56b5] dark:bg-blue-950 dark:text-blue-300">
                    <Building2 size={21} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold transition hover:text-[#3a56b5] hover:underline dark:hover:text-blue-400">
                      {company.name}
                    </p>

                    <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                      {company.industry || "Industry not specified"}
                    </p>

                    {company.description && (
                      <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600 dark:text-slate-300">
                        {company.description}
                      </p>
                    )}

                    <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                      Added{" "}
                      {new Date(company.created_at).toLocaleDateString(
                        "en-IN",
                        {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </p>
                  </div>
                </Link>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditing(company)}
                    disabled={saving || deletingId !== null}
                    aria-label={`Edit ${company.name}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium transition hover:bg-blue-50 hover:text-[#3a56b5] disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"
                  >
                    <Pencil size={15} />
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteCompany(company)}
                    disabled={saving || deletingId !== null}
                    aria-label={`Delete ${company.name}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
                  >
                    {deletingId === company.id ? (
                      <LoaderCircle size={15} className="animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                    {deletingId === company.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        <AlertTriangle size={19} className="mt-0.5 shrink-0" />
        <p>
          Deleting a company may also delete related documents, financial
          records, risk assessments, and reports due to database cascade rules.
          Review the confirmation carefully before deleting.
        </p>
      </section>
    </div>
  );
}

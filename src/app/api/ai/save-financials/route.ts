import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP"];
const SUPPORTED_UNITS = ["rupees", "thousands", "lakhs", "millions", "crores"];
const SUPPORTED_SCOPES = ["consolidated", "standalone", "unknown"];

const FINANCIAL_FIELDS = [
  "revenue",
  "expenses",
  "net_profit",
  "total_assets",
  "total_liabilities",
  "current_assets",
  "current_liabilities",
  "total_debt",
  "operating_cash_flow",
] as const;

type FinancialField = (typeof FINANCIAL_FIELDS)[number];

type ApprovedRecord = {
  fiscal_year: number;
  currency: string;
  amount_unit: string;
  statement_scope: string;
} & Record<FinancialField, number | null>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate the user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to save financial records." },
        { status: 401 },
      );
    }

    // 2. Validate the request.
    const body: unknown = await request.json().catch(() => null);

    if (!isObject(body)) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 },
      );
    }

    const documentId = body.documentId;
    const records = body.records;

    if (typeof documentId !== "string" || !UUID_REGEX.test(documentId)) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 },
      );
    }

    if (
      !Array.isArray(records) ||
      records.length === 0 ||
      records.length > 20
    ) {
      return NextResponse.json(
        { error: "Select between 1 and 20 financial years to save." },
        { status: 400 },
      );
    }

    // 3. Verify document ownership.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, company_id, file_type, file_name, status")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (documentError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 },
      );
    }

    if (
      document.file_type !== "application/pdf" ||
      !document.file_name.toLowerCase().endsWith(".pdf") ||
      document.status !== "processed"
    ) {
      return NextResponse.json(
        { error: "A successfully processed PDF is required." },
        { status: 400 },
      );
    }

    // 4. Verify company ownership.
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id")
      .eq("id", document.company_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found or access denied." },
        { status: 404 },
      );
    }

    // 5. Validate every approved financial year.
    const approvedRecords: ApprovedRecord[] = [];
    const submittedYears = new Set<number>();

    for (let index = 0; index < records.length; index++) {
      const item: unknown = records[index];

      if (!isObject(item)) {
        return NextResponse.json(
          { error: `Invalid financial record at position ${index + 1}.` },
          { status: 400 },
        );
      }

      const year = item.fiscal_year;
      const currency = item.currency;
      const amountUnit = item.amount_unit;
      const statementScope = item.statement_scope;

      if (
        typeof year !== "number" ||
        !Number.isInteger(year) ||
        year < 1900 ||
        year > 2200
      ) {
        return NextResponse.json(
          { error: `Invalid fiscal year at position ${index + 1}.` },
          { status: 400 },
        );
      }

      if (submittedYears.has(year)) {
        return NextResponse.json(
          { error: `Fiscal year ${year} was selected more than once.` },
          { status: 400 },
        );
      }

      submittedYears.add(year);

      if (
        typeof currency !== "string" ||
        !SUPPORTED_CURRENCIES.includes(currency)
      ) {
        return NextResponse.json(
          {
            error: `Select a supported currency for FY${year}. Unknown currency cannot be saved.`,
          },
          { status: 400 },
        );
      }

      if (
        typeof amountUnit !== "string" ||
        !SUPPORTED_UNITS.includes(amountUnit)
      ) {
        return NextResponse.json(
          { error: `Select a supported amount unit for FY${year}.` },
          { status: 400 },
        );
      }

      if (
        typeof statementScope !== "string" ||
        !SUPPORTED_SCOPES.includes(statementScope)
      ) {
        return NextResponse.json(
          { error: `Select a valid statement scope for FY${year}.` },
          { status: 400 },
        );
      }

      const financialValues = {} as Record<FinancialField, number | null>;
      let hasAtLeastOneValue = false;

      for (const field of FINANCIAL_FIELDS) {
        const value = item[field];

        if (value === null || value === undefined) {
          financialValues[field] = null;
          continue;
        }

        if (typeof value !== "number" || !Number.isFinite(value)) {
          return NextResponse.json(
            {
              error: `${field.replaceAll("_", " ")} in FY${year} must be a valid number or null.`,
            },
            { status: 400 },
          );
        }

        financialValues[field] = value;
        hasAtLeastOneValue = true;
      }

      if (!hasAtLeastOneValue) {
        return NextResponse.json(
          { error: `FY${year} has no financial values to save.` },
          { status: 400 },
        );
      }

      approvedRecords.push({
        fiscal_year: year,
        currency,
        amount_unit: amountUnit,
        statement_scope: statementScope,
        ...financialValues,
      });
    }

    // 6. Check for existing fiscal years before inserting.
    const years = approvedRecords.map((record) => record.fiscal_year);

    const { data: existingRecords, error: existingError } = await supabase
      .from("financial_records")
      .select("fiscal_year")
      .eq("company_id", document.company_id)
      .eq("user_id", user.id)
      .in("fiscal_year", years);

    if (existingError) throw existingError;

    if (existingRecords && existingRecords.length > 0) {
      const duplicateYears = existingRecords
        .map((record) => record.fiscal_year)
        .join(", ");

      return NextResponse.json(
        {
          error: `Financial records already exist for FY${duplicateYears}. Edit the existing records instead.`,
          duplicateYears: existingRecords.map((record) => record.fiscal_year),
        },
        { status: 409 },
      );
    }

    // 7. Insert approved records without overwriting existing data.
    const rowsToInsert = approvedRecords.map((record) => ({
      ...record,
      company_id: document.company_id,
      user_id: user.id,
      document_id: document.id,
    }));

    const { data: insertedRecords, error: insertError } = await supabase
      .from("financial_records")
      .insert(rowsToInsert)
      .select("id, fiscal_year");

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json(
          {
            error:
              "A financial record for one of these fiscal years already exists. Refresh your records and try again.",
          },
          { status: 409 },
        );
      }

      throw insertError;
    }

    // 8. Return the saved fiscal years.
    return NextResponse.json({
      success: true,
      message: `Successfully saved ${insertedRecords?.length ?? 0} approved financial records.`,
      savedRecords: insertedRecords ?? [],
    });
  } catch (error) {
    console.error("AI financial record save error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save the approved financial records.",
      },
      { status: 500 },
    );
  }
}

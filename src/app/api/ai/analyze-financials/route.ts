import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { gemini } from "@/lib/ai/gemini";

import {
  financialAnalysisSchema,
  type FinancialAnalysis,
} from "@/lib/ai/financial-analysis-schema";

export const runtime = "nodejs";

const MODEL = "gemini-3.8-flash";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const FINANCIAL_FIELDS = [
  "revenue",
  "expenses",
  "net_profit",
  "total_assets",
  "total_liabilities",
  "total_debt",
  "operating_cash_flow",
] as const;

type FinancialField = (typeof FINANCIAL_FIELDS)[number];

type FinancialRecord = {
  fiscal_year: number;
  currency: string;
  amount_unit: string;
  statement_scope: string;
} & Record<FinancialField, number | null>;

type AnalysisRecord = FinancialRecord & {
  net_profit_margin: number | null;
  revenue_growth: number | null;
  profit_growth: number | null;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function calculateGrowth(
  current: number | null,
  previous: number | null,
): number | null {
  if (current === null || previous === null || previous <= 0) {
    return null;
  }

  return ((current - previous) / previous) * 100;
}

function calculateAnalysisRecords(
  records: FinancialRecord[],
): AnalysisRecord[] {
  const recordsByYear = new Map(
    records.map((record) => [record.fiscal_year, record]),
  );

  return records.map((record) => {
    const previousYear = recordsByYear.get(record.fiscal_year - 1);

    return {
      ...record,

      net_profit_margin:
        record.net_profit !== null &&
        record.revenue !== null &&
        record.revenue !== 0
          ? (record.net_profit / record.revenue) * 100
          : null,

      revenue_growth: previousYear
        ? calculateGrowth(record.revenue, previousYear.revenue)
        : null,

      profit_growth: previousYear
        ? calculateGrowth(record.net_profit, previousYear.net_profit)
        : null,
    };
  });
}

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    executive_summary: {
      type: Type.STRING,
    },

    key_findings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: ["strength", "watch", "neutral"],
          },
          title: {
            type: Type.STRING,
          },
          explanation: {
            type: Type.STRING,
          },
          fiscal_years: {
            type: Type.ARRAY,
            items: {
              type: Type.INTEGER,
            },
          },
          metrics: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
              enum: [
                "revenue",
                "expenses",
                "net_profit",
                "total_assets",
                "total_liabilities",
                "total_debt",
                "operating_cash_flow",
                "net_profit_margin",
                "revenue_growth",
                "profit_growth",
              ],
            },
          },
        },
        required: [
          "category",
          "title",
          "explanation",
          "fiscal_years",
          "metrics",
        ],
      },
    },

    areas_to_investigate: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
          },
          explanation: {
            type: Type.STRING,
          },
          fiscal_years: {
            type: Type.ARRAY,
            items: {
              type: Type.INTEGER,
            },
          },
          metrics: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
            },
          },
        },
        required: ["title", "explanation", "fiscal_years", "metrics"],
      },
    },

    limitations: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
      },
    },
  },

  required: [
    "executive_summary",
    "key_findings",
    "areas_to_investigate",
    "limitations",
  ],
};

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
        { error: "Please log in to generate financial insights." },
        { status: 401 },
      );
    }

    // 2. Validate the company ID.
    const body: unknown = await request.json().catch(() => null);

    if (!isObject(body)) {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 },
      );
    }

    const companyId = body.companyId;

    if (typeof companyId !== "string" || !UUID_REGEX.test(companyId)) {
      return NextResponse.json(
        { error: "A valid company ID is required." },
        { status: 400 },
      );
    }

    // 3. Verify company ownership.
    const { data: company, error: companyError } = await supabase
      .from("companies")
      .select("id, name")
      .eq("id", companyId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (companyError || !company) {
      return NextResponse.json(
        { error: "Company not found or access denied." },
        { status: 404 },
      );
    }

    // 4. Retrieve saved financial records.
    const { data: storedRecords, error: recordsError } = await supabase
      .from("financial_records")
      .select(
        `
        fiscal_year,
        currency,
        amount_unit,
        statement_scope,
        revenue,
        expenses,
        net_profit,
        total_assets,
        total_liabilities,
        total_debt,
        operating_cash_flow
      `,
      )
      .eq("company_id", company.id)
      .eq("user_id", user.id)
      .order("fiscal_year", { ascending: true });

    if (recordsError) {
      console.error("Financial records retrieval error:", recordsError);

      return NextResponse.json(
        { error: "Could not retrieve the company's financial records." },
        { status: 500 },
      );
    }

    if (!storedRecords || storedRecords.length === 0) {
      return NextResponse.json(
        {
          error:
            "No financial records are available. Add financial records before generating AI insights.",
        },
        { status: 422 },
      );
    }

    // 5. Normalize the retrieved financial values.
    const records: FinancialRecord[] = storedRecords.map((record) => {
      const financialValues = {} as Record<FinancialField, number | null>;

      for (const field of FINANCIAL_FIELDS) {
        financialValues[field] = toFiniteNumber(record[field]);
      }

      return {
        fiscal_year: Number(record.fiscal_year),
        currency: record.currency,
        amount_unit: record.amount_unit,
        statement_scope: record.statement_scope,
        ...financialValues,
      };
    });

    // 6. Use the latest record's reporting basis.
    // Never mix currencies, units, or statement scopes.
    const latestRecord = records[records.length - 1];

    const compatibleRecords = records.filter(
      (record) =>
        record.currency === latestRecord.currency &&
        record.amount_unit === latestRecord.amount_unit &&
        record.statement_scope === latestRecord.statement_scope,
    );

    const excludedRecordCount = records.length - compatibleRecords.length;

    // 7. Calculate derived financial metrics in application code.
    const analysisRecords = calculateAnalysisRecords(compatibleRecords);

    // 8. Prepare grounded data for Gemini.
    const financialContext = {
      company: company.name,

      reporting_basis: {
        currency: latestRecord.currency,
        amount_unit: latestRecord.amount_unit,
        statement_scope: latestRecord.statement_scope,
      },

      records_analyzed: analysisRecords.length,
      excluded_incompatible_records: excludedRecordCount,

      financial_years: analysisRecords,
    };

    // 9. Request financial analysis from Gemini.
    const response = await gemini.models.generateContent({
      model: MODEL,

      contents: `
You are FinDue's AI Financial Analyst.

Your task is to analyze the supplied company's approved financial
records and produce a careful financial due-diligence summary.

COMPANY FINANCIAL DATA:

${JSON.stringify(financialContext, null, 2)}

STRICT ANALYSIS RULES:

1. Use only the financial data supplied above.

2. Never invent, estimate, or fabricate financial figures.

3. Never invent missing financial values or assume that a missing
   value is zero.

4. All financial figures must be interpreted using the supplied
   currency and amount unit.

5. Never mix different currencies, amount units, or statement scopes.

6. Revenue growth and profit growth are calculated by the application.
   If they are null, treat them as unavailable. Do not invent them.

7. Growth percentages are calculated only when the previous fiscal
   year's corresponding value is positive and available.

8. Net profit margin is calculated by the application.
   If it is null, treat it as unavailable.

9. Do not claim a cause for a financial change unless the supplied
   data explicitly supports that cause.

10. Distinguish factual observations from potential risks and
    areas that require further investigation.

11. Do not make unsupported claims about competitors, industry
    averages, market conditions, management quality, or future results.

12. A rising revenue figure does not automatically mean improving
    profitability or financial health.

13. Consider profitability, revenue trends, expenses, assets,
    liabilities, debt, and operating cash flow where data is available.

14. If only one fiscal year is available, do not claim year-over-year
    improvement or deterioration.

15. If financial information is missing, explain the limitation
    instead of drawing an unsupported conclusion.

16. Use fiscal years explicitly when referring to financial trends.

17. Keep the executive summary concise and useful for due diligence.

18. Classify findings as:
    - strength: a positive observation supported by the data.
    - watch: a potential concern or an area requiring attention.
    - neutral: an observation that does not clearly indicate either.

19. Areas to investigate should identify what additional information
    would help validate a potential concern. Do not present an
    unverified hypothesis as an established fact.

20. Do not provide investment recommendations, credit approvals,
    valuations, or guarantees of financial performance.

21. Return only JSON matching the required response schema.

22. Include limitations whenever the available data is insufficient
    for a reliable conclusion.

23. Reference only fiscal years and metric names that exist in
    the supplied financial data.

Generate the analysis now.
`,

      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0,
      },
    });

    if (!response.text) {
      throw new Error("Gemini returned an empty financial analysis.");
    }

    // 10. Parse Gemini's response.
    let parsedResponse: unknown;

    try {
      parsedResponse = JSON.parse(response.text);
    } catch {
      throw new Error("Gemini returned invalid JSON.");
    }

    // 11. Validate the response using Zod.
    const validation = financialAnalysisSchema.safeParse(parsedResponse);

    if (!validation.success) {
      console.error(
        "Financial analysis validation failed:",
        validation.error.flatten(),
      );

      throw new Error(
        "Gemini returned financial analysis in an unexpected format.",
      );
    }

    const analysis: FinancialAnalysis = validation.data;

    // 12. Return insights without modifying the database.
    return NextResponse.json({
      success: true,
      message: "AI financial analysis generated successfully.",

      company: {
        id: company.id,
        name: company.name,
      },

      reportingBasis: financialContext.reporting_basis,

      metadata: {
        recordsAnalyzed: analysisRecords.length,
        excludedIncompatibleRecords: excludedRecordCount,
        fiscalYears: analysisRecords.map((record) => record.fiscal_year),
        generatedAt: new Date().toISOString(),
      },

      analysis,
    });
  } catch (error) {
    console.error("AI financial analysis error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not generate AI financial insights.",
      },
      { status: 500 },
    );
  }
}

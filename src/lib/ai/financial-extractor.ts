import "server-only";

import { Type } from "@google/genai";
import { gemini } from "@/lib/ai/gemini";

import {
  financialExtractionSchema,
  type FinancialExtraction,
} from "@/lib/ai/financial-schema";

// Keep the existing model selection for now.
// We will verify the model's availability before the live API test.
const MODEL = "gemini-3.8-flash";

function financialValueResponseSchema() {
  return {
    type: Type.OBJECT,
    properties: {
      value: {
        type: Type.NUMBER,
        nullable: true,
      },
      source_text: {
        type: Type.STRING,
        nullable: true,
      },
      page_number: {
        type: Type.INTEGER,
        nullable: true,
      },
      status: {
        type: Type.STRING,
        enum: ["reported", "not_found", "ambiguous"],
      },
    },
    required: ["value", "source_text", "page_number", "status"],
  };
}

function normalizeEvidenceText(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function validateExtractionEvidence(
  extraction: FinancialExtraction,
  extractedText: string,
): void {
  // Build a map of actual PDF page numbers and their text.
  const pageMarkers = [...extractedText.matchAll(/PDF PAGE\s+(\d+)/gi)];

  const pageTexts = new Map<number, string>();

  for (let i = 0; i < pageMarkers.length; i++) {
    const marker = pageMarkers[i];
    const pageNumber = Number(marker[1]);

    const start = marker.index! + marker[0].length;
    const end =
      i + 1 < pageMarkers.length
        ? pageMarkers[i + 1].index!
        : extractedText.length;

    pageTexts.set(pageNumber, extractedText.slice(start, end));
  }

  if (pageTexts.size === 0) {
    throw new Error(
      "Could not identify PDF page markers for evidence validation.",
    );
  }

  // Reject duplicate financial years.
  const years = extraction.financial_years.map((year) => year.fiscal_year);

  if (new Set(years).size !== years.length) {
    throw new Error("Gemini returned duplicate financial years.");
  }

  const financialFields = [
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

  for (const year of extraction.financial_years) {
    for (const field of financialFields) {
      const item = year[field];

      if (item.status === "reported") {
        if (
          item.value === null ||
          !Number.isFinite(item.value) ||
          !item.source_text?.trim() ||
          item.page_number === null
        ) {
          throw new Error(
            `Invalid reported evidence for ${field}, FY${year.fiscal_year}.`,
          );
        }

        const pageText = pageTexts.get(item.page_number);

        if (!pageText) {
          throw new Error(
            `Invalid PDF page ${item.page_number} for ${field}, FY${year.fiscal_year}.`,
          );
        }

        const normalizedPage = normalizeEvidenceText(pageText);
        const normalizedSource = normalizeEvidenceText(item.source_text);

        if (!normalizedPage.includes(normalizedSource)) {
          throw new Error(
            `Supporting source text for ${field}, FY${year.fiscal_year}, was not found on PDF page ${item.page_number}.`,
          );
        }
      }

      if (item.status === "not_found") {
        if (
          item.value !== null ||
          item.source_text !== null ||
          item.page_number !== null
        ) {
          throw new Error(
            `A not_found value contains unsupported data for ${field}, FY${year.fiscal_year}.`,
          );
        }
      }

      if (item.status === "ambiguous" && item.value !== null) {
        throw new Error(
          `An ambiguous value must not contain a numeric value for ${field}, FY${year.fiscal_year}.`,
        );
      }
    }
  }
}

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    document_type: {
      type: Type.STRING,
      enum: [
        "annual_report",
        "income_statement",
        "balance_sheet",
        "cash_flow_statement",
        "financial_statement",
        "other",
      ],
    },

    company_name: {
      type: Type.STRING,
      nullable: true,
    },

    reporting_period: {
      type: Type.STRING,
      nullable: true,
    },

    statement_scope: {
      type: Type.STRING,
      enum: ["consolidated", "standalone", "unknown"],
    },

    accounting_framework: {
      type: Type.STRING,
      enum: ["ind_as", "ifrs", "us_gaap", "other", "unknown"],
    },

    amount_unit: {
      type: Type.STRING,
      enum: ["rupees", "thousands", "lakhs", "millions", "crores", "unknown"],
    },

    extraction_notes: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
      },
    },

    financial_years: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fiscal_year: {
            type: Type.INTEGER,
          },

          currency: {
            type: Type.STRING,
            enum: ["INR", "USD", "EUR", "GBP", "unknown"],
          },

          revenue: financialValueResponseSchema(),
          expenses: financialValueResponseSchema(),
          net_profit: financialValueResponseSchema(),

          total_assets: financialValueResponseSchema(),
          total_liabilities: financialValueResponseSchema(),

          current_assets: financialValueResponseSchema(),
          current_liabilities: financialValueResponseSchema(),

          total_debt: financialValueResponseSchema(),
          operating_cash_flow: financialValueResponseSchema(),
        },

        required: [
          "fiscal_year",
          "currency",
          "revenue",
          "expenses",
          "net_profit",
          "total_assets",
          "total_liabilities",
          "current_assets",
          "current_liabilities",
          "total_debt",
          "operating_cash_flow",
        ],
      },
    },
  },

  required: [
    "document_type",
    "company_name",
    "reporting_period",
    "statement_scope",
    "accounting_framework",
    "amount_unit",
    "extraction_notes",
    "financial_years",
  ],
};

export async function extractFinancialData(
  extractedText: string,
): Promise<FinancialExtraction> {
  const text = extractedText.trim();

  if (!text) {
    throw new Error("The document contains no extracted text.");
  }

  if (text.length > 500_000) {
    throw new Error(
      "The extracted document is too large for this extraction request.",
    );
  }

  const response = await gemini.models.generateContent({
    model: MODEL,

    contents: `
You are a financial document extraction specialist working for FinDue,
a financial due-diligence platform.

Your task is to extract financial information from the supplied
financial statement pages.

DOCUMENT CONTEXT:
- These pages were selected from an annual report.
- The initial extraction targets consolidated financial statements.
- The document may contain multiple financial years.
- Preserve the original financial amounts and units.

STRICT EXTRACTION RULES:

1. Extract only values explicitly supported by the supplied text.

2. Never invent, estimate, assume, or fabricate financial values.

3. Extract every financial year explicitly available in the statements.

4. Identify the fiscal year, not the annual report publication year.
   For example, a year ended March 31, 2025 is fiscal year 2025.

5. Preserve the original currency.
   Use INR, USD, EUR, or GBP only when explicitly supported.
   If the currency cannot be established from the document,
   use "unknown". Never guess or convert currencies.

6. Preserve the original amount unit.
   For example, if the statement says "(In ₹ crore)",
   set amount_unit to "crores".

7. NEVER convert amounts between rupees, lakhs, millions, or crores.

8. Do not remove the distinction between currency and amount unit.
   INR crore is not the same as INR rupees.

9. Identify whether the statements are consolidated or standalone.
   If this cannot be established, use "unknown".

10. Identify the accounting framework only when supported by the
    supplied document text. Otherwise use "unknown".

11. Do not confuse revenue from operations with total income.

12. Use "Revenue from operations" for revenue when that line exists.

13. Use "Total expenses" for expenses when that line exists.

14. Use "Profit for the year" for net profit when that line exists.
    Do not substitute profit attributable to owners.

15. Do not confuse total liabilities with total debt.

16. Do not treat lease liabilities as total debt unless the document
    explicitly identifies them as total debt.

17. Do not calculate missing financial values.
    In particular, do not add current and non-current liabilities
    to fabricate a reported total liabilities figure.

18. Do not calculate total debt from individual liability items.

19. Represent unavailable values using:
    value: null
    source_text: null
    page_number: null
    status: "not_found"

20. If the document contains conflicting or unclear values, use:
    value: null
    status: "ambiguous"
    Explain the issue in extraction_notes.

21. For every reported value:
    - Provide the numeric value.
    - Provide the exact supporting source_text.
    - Provide the original PDF page number.
    - Set status to "reported".

22. Page numbers must match the PDF page labels included in the
    supplied text, such as "PDF PAGE 274".
    Never invent page numbers.

23. Numeric values must not contain currency symbols or formatting
    separators. Convert Indian comma-grouped numbers such as
    1,48,903 into the numeric value 148903.

24. Preserve negative values as negative numbers.

25. Ignore signatures, director details, auditor details and
    unrelated explanatory content unless needed to clarify a
    financial value.

26. Add extraction_notes for missing, ambiguous or important
    limitations.

27. Return only structured data matching the required JSON schema.

FINANCIAL STATEMENT TEXT:

${text}
`,

    config: {
      responseMimeType: "application/json",
      responseSchema,
      temperature: 0,
    },
  });

  if (!response.text) {
    throw new Error("Gemini returned an empty extraction response.");
  }

  let parsedResponse: unknown;

  try {
    parsedResponse = JSON.parse(response.text);
  } catch {
    throw new Error("Gemini returned invalid JSON.");
  }

  const validation = financialExtractionSchema.safeParse(parsedResponse);

  if (!validation.success) {
    console.error(
      "Financial extraction validation failed:",
      validation.error.flatten(),
    );

    throw new Error("Gemini returned financial data in an unexpected format.");
  }

  // Verify that reported values have supporting PDF evidence.
  validateExtractionEvidence(validation.data, text);

  return validation.data;
}

import { z } from "zod";

const financialValueSchema = z.object({
  value: z.number().finite().nullable(),
  source_text: z.string().nullable(),
  page_number: z.number().int().positive().nullable(),
  status: z.enum(["reported", "not_found", "ambiguous"]),
});

export const financialYearSchema = z.object({
  fiscal_year: z.number().int().min(1900).max(2200),

  currency: z.enum(["INR", "USD", "EUR", "GBP", "unknown"]),

  revenue: financialValueSchema,
  expenses: financialValueSchema,
  net_profit: financialValueSchema,

  total_assets: financialValueSchema,
  total_liabilities: financialValueSchema,

  current_assets: financialValueSchema,
  current_liabilities: financialValueSchema,

  total_debt: financialValueSchema,
  operating_cash_flow: financialValueSchema,
});

export const financialExtractionSchema = z.object({
  document_type: z.enum([
    "annual_report",
    "income_statement",
    "balance_sheet",
    "cash_flow_statement",
    "financial_statement",
    "other",
  ]),

  company_name: z.string().nullable(),

  reporting_period: z.string().nullable(),

  // Whether the financial statements represent the group or parent company.
  statement_scope: z.enum(["consolidated", "standalone", "unknown"]),

  // Accounting framework used in the statements.
  accounting_framework: z.enum([
    "ind_as",
    "ifrs",
    "us_gaap",
    "other",
    "unknown",
  ]),

  // Unit used for the financial amounts.
  amount_unit: z.enum([
    "rupees",
    "thousands",
    "lakhs",
    "millions",
    "crores",
    "unknown",
  ]),

  extraction_notes: z.array(z.string()),

  financial_years: z.array(financialYearSchema),
});

export type FinancialValue = z.infer<typeof financialValueSchema>;
export type FinancialYear = z.infer<typeof financialYearSchema>;
export type FinancialExtraction = z.infer<typeof financialExtractionSchema>;

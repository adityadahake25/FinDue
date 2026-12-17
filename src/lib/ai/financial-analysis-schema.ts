import { z } from "zod";

export const financialAnalysisSchema = z.object({
  executive_summary: z.string().min(1).max(1200),

  key_findings: z
    .array(
      z.object({
        category: z.enum(["strength", "watch", "neutral"]),
        title: z.string().min(1).max(120),
        explanation: z.string().min(1).max(600),
        fiscal_years: z.array(z.number().int().min(1900).max(2200)),
        metrics: z.array(
          z.enum([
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
          ]),
        ),
      }),
    )
    .min(1)
    .max(10),

  areas_to_investigate: z
    .array(
      z.object({
        title: z.string().min(1).max(120),
        explanation: z.string().min(1).max(600),
        fiscal_years: z.array(z.number().int().min(1900).max(2200)),
        metrics: z.array(z.string().min(1).max(80)),
      }),
    )
    .max(6),

  limitations: z.array(z.string().min(1).max(300)).max(10),
});

export type FinancialAnalysis = z.infer<typeof financialAnalysisSchema>;

export type FinancialStatementType =
  | "balance_sheet"
  | "profit_and_loss"
  | "cash_flow";

export type StatementScope = "consolidated" | "standalone" | "unknown";

export interface StoredPdfPage {
  page: number;
  text: string;
}

export interface FinancialPageCandidate extends StoredPdfPage {
  statementType: FinancialStatementType;
  scope: StatementScope;
}

export interface FinancialStatementSection {
  statementType: FinancialStatementType;
  scope: StatementScope;
  pages: number[];
  text: string;
}

function identifyStatement(text: string): FinancialStatementType | null {
  // PDF text can contain either newline characters or HTML-style breaks.
  const lines = text
    .split(/\r?\n|<br\s*\/?>/i)
    .map((line) => line.replace(/\s+/g, " ").trim().toLowerCase())
    .filter(Boolean);

  // Only accept a heading that occupies its own line.
  // This avoids matching references inside explanatory paragraphs.
  for (const line of lines) {
    const heading = line.replace(/\s*\(contd\.?\)\s*$/, "").trim();

    if (
      /^(?:consolidated\s+|standalone\s+)?statement of cash flows?$/.test(
        heading,
      ) ||
      /^(?:consolidated\s+|standalone\s+)?cash flow statement$/.test(heading)
    ) {
      return "cash_flow";
    }

    if (
      /^(?:consolidated\s+|standalone\s+)?statement of profit (?:and|or) loss$/.test(
        heading,
      ) ||
      /^(?:consolidated\s+|standalone\s+)?income statement$/.test(heading)
    ) {
      return "profit_and_loss";
    }

    if (/^(?:consolidated\s+|standalone\s+)?balance sheet$/.test(heading)) {
      return "balance_sheet";
    }
  }

  return null;
}

function identifyScope(text: string): StatementScope {
  const normalized = text.toLowerCase();

  if (/\bconsolidated\b/.test(normalized)) {
    return "consolidated";
  }

  if (/\bstandalone\b/.test(normalized)) {
    return "standalone";
  }

  return "unknown";
}

export function detectFinancialPages(
  storedPages: unknown,
): FinancialPageCandidate[] {
  if (!Array.isArray(storedPages)) {
    throw new Error("Stored PDF page data is missing or invalid.");
  }

  const candidates: FinancialPageCandidate[] = [];

  for (const item of storedPages) {
    if (
      typeof item !== "object" ||
      item === null ||
      !("page" in item) ||
      !("text" in item)
    ) {
      continue;
    }

    const page = item as {
      page: unknown;
      text: unknown;
    };

    if (
      typeof page.page !== "number" ||
      !Number.isInteger(page.page) ||
      page.page < 1 ||
      typeof page.text !== "string" ||
      !page.text.trim()
    ) {
      continue;
    }

    const statementType = identifyStatement(page.text);

    if (!statementType) {
      continue;
    }

    candidates.push({
      page: page.page,
      text: page.text,
      statementType,
      scope: identifyScope(page.text),
    });
  }

  return candidates.sort((a, b) => a.page - b.page);
}

// Groups detected pages by financial statement type and scope.
export function buildFinancialStatementSections(
  candidates: FinancialPageCandidate[],
): FinancialStatementSection[] {
  const groups = new Map<string, FinancialPageCandidate[]>();

  for (const candidate of candidates) {
    const key = `${candidate.scope}:${candidate.statementType}`;

    const existing = groups.get(key) ?? [];
    existing.push(candidate);

    groups.set(key, existing);
  }

  return Array.from(groups.values()).map((pages) => {
    const sortedPages = [...pages].sort((a, b) => a.page - b.page);

    const firstPage = sortedPages[0];

    return {
      statementType: firstPage.statementType,
      scope: firstPage.scope,
      pages: sortedPages.map((page) => page.page),
      text: sortedPages
        .map((page) => `PDF PAGE ${page.page}\n${page.text}`)
        .join("\n\n"),
    };
  });
}

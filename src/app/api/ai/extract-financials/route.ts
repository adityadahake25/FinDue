import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

import {
  detectFinancialPages,
  buildFinancialStatementSections,
} from "@/lib/ai/financial-page-detector";

import { extractFinancialData } from "@/lib/ai/financial-extractor";

export const runtime = "nodejs";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
        { error: "Please log in to extract financial data." },
        { status: 401 },
      );
    }

    // 2. Validate the document ID.
    const body = await request.json().catch(() => null);
    const documentId = body?.documentId;

    if (typeof documentId !== "string" || !UUID_REGEX.test(documentId)) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 },
      );
    }

    // 3. Verify document ownership.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, company_id, file_name, file_type, status")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (documentError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 },
      );
    }

    // 4. Validate the PDF.
    if (
      document.file_type !== "application/pdf" ||
      !document.file_name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        {
          error: "Financial AI extraction currently supports PDF files only.",
        },
        { status: 400 },
      );
    }

    if (document.status !== "processed") {
      return NextResponse.json(
        {
          error: "Please process the PDF before using AI extraction.",
        },
        { status: 409 },
      );
    }

    // 5. Retrieve page-level extracted text.
    const { data: storedExtraction, error: extractionError } = await supabase
      .from("document_extractions")
      .select("page_texts, page_count, character_count")
      .eq("document_id", document.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (extractionError) {
      console.error("Page text retrieval error:", extractionError);

      return NextResponse.json(
        { error: "Could not retrieve the extracted PDF pages." },
        { status: 500 },
      );
    }

    if (!storedExtraction?.page_texts) {
      return NextResponse.json(
        {
          error:
            "Page-level text is unavailable. Please process the PDF again.",
        },
        { status: 404 },
      );
    }

    // 6. Detect financial statement pages.
    const allCandidates = detectFinancialPages(storedExtraction.page_texts);

    // First extraction: consolidated financial statements only.
    const candidates = allCandidates.filter(
      (candidate) => candidate.scope === "consolidated",
    );

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "No consolidated financial statements were detected in this PDF.",
        },
        { status: 422 },
      );
    }

    // 7. Group continuation pages into complete statements.
    const sections = buildFinancialStatementSections(candidates);

    if (sections.length === 0) {
      return NextResponse.json(
        {
          error: "Could not group the detected financial statement pages.",
        },
        { status: 422 },
      );
    }

    // 8. Prepare only the relevant statement text for Gemini.
    const financialStatementText = sections
      .map(
        (section) => `
STATEMENT TYPE: ${section.statementType}
STATEMENT SCOPE: ${section.scope}
PDF PAGES: ${section.pages.join(", ")}

${section.text}
`,
      )
      .join("\n\n================================\n\n");

    if (!financialStatementText.trim()) {
      return NextResponse.json(
        { error: "The detected financial statements contain no text." },
        { status: 422 },
      );
    }

    if (financialStatementText.length > 500_000) {
      return NextResponse.json(
        {
          error:
            "The selected financial statements are too large for one extraction request.",
        },
        { status: 413 },
      );
    }

    // 9. Send the grouped financial statements to Gemini.
    const financialData = await extractFinancialData(financialStatementText);

    // 10. Return the extraction as a review draft.
    // No financial records are inserted into the database here.
    return NextResponse.json({
      success: true,
      message: "AI financial extraction completed successfully.",

      document: {
        id: document.id,
        fileName: document.file_name,
        companyId: document.company_id,
        pageCount: storedExtraction.page_count,
        characterCount: storedExtraction.character_count,
      },

      detection: {
        candidateCount: candidates.length,
        sectionCount: sections.length,

        sections: sections.map((section) => ({
          statementType: section.statementType,
          scope: section.scope,
          pages: section.pages,
          characterCount: section.text.length,
        })),
      },

      extraction: financialData,
    });
  } catch (error) {
    console.error("AI financial extraction error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not extract financial data using AI.",
      },
      { status: 500 },
    );
  }
}

import { getData } from "pdf-parse/worker";
import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

PDFParse.setWorker(getData());

const BUCKET_NAME = "financial-documents";

export async function GET(request: Request) {
  try {
    // 1. Authenticate the user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to view extracted documents." },
        { status: 401 },
      );
    }

    // 2. Get the document ID from the URL.
    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get("documentId");

    if (
      !documentId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        documentId,
      )
    ) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 },
      );
    }

    // 3. Verify that the document belongs to the user.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, file_name, status")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (documentError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 },
      );
    }

    // 4. Retrieve the saved extraction.
    const { data: extraction, error: extractionError } = await supabase
      .from("document_extractions")
      .select("extracted_text, page_count, character_count, created_at")
      .eq("document_id", document.id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (extractionError) {
      console.error("Extraction retrieval error:", extractionError);

      return NextResponse.json(
        { error: "Could not retrieve extracted document text." },
        { status: 500 },
      );
    }

    if (!extraction) {
      return NextResponse.json(
        { error: "No extracted text is available for this document yet." },
        { status: 404 },
      );
    }

    // 5. Return the extracted content.
    return NextResponse.json({
      success: true,
      documentId: document.id,
      fileName: document.file_name,
      status: document.status,
      extractedText: extraction.extracted_text,
      pageCount: extraction.page_count,
      characterCount: extraction.character_count,
      createdAt: extraction.created_at,
    });
  } catch (error) {
    console.error("Get extracted document error:", error);

    return NextResponse.json(
      { error: "Could not retrieve the extracted document." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let parser: PDFParse | undefined;
  let ownedDocumentId: string | null = null;
  let supabase: Awaited<ReturnType<typeof createClient>> | null = null;

  try {
    // 1. Authenticate the user.
    supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please log in to process documents." },
        { status: 401 },
      );
    }

    // 2. Read the document ID.
    const body = await request.json().catch(() => null);
    const documentId = body?.documentId;

    if (
      typeof documentId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        documentId,
      )
    ) {
      return NextResponse.json(
        { error: "A valid document ID is required." },
        { status: 400 },
      );
    }

    // 3. Find a document owned by the authenticated user.
    const { data: document, error: documentError } = await supabase
      .from("documents")
      .select("id, file_name, file_type, storage_path")
      .eq("id", documentId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (documentError || !document) {
      return NextResponse.json(
        { error: "Document not found or access denied." },
        { status: 404 },
      );
    }

    ownedDocumentId = document.id;

    // 4. Only PDFs are supported by this extraction API.
    if (
      document.file_type !== "application/pdf" ||
      !document.file_name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Only PDF documents can be processed." },
        { status: 400 },
      );
    }

    // 5. Mark the document as processing.
    const { error: processingError } = await supabase
      .from("documents")
      .update({ status: "processing" })
      .eq("id", document.id)
      .eq("user_id", user.id);

    if (processingError) throw processingError;

    // 6. Download the PDF from private Supabase Storage.
    const { data: file, error: downloadError } = await supabase.storage
      .from(BUCKET_NAME)
      .download(document.storage_path);

    if (downloadError || !file) {
      throw new Error("Could not download the PDF from Storage.");
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      throw new Error("The PDF must be between 1 byte and 10 MB.");
    }

    // 7. Extract text using pdf-parse.
    const buffer = Buffer.from(await file.arrayBuffer());

    parser = new PDFParse({
      data: buffer,
      useSystemFonts: true,
    });

    const result = await parser.getText();
    const extractedText = result.text.trim();

    if (!extractedText) {
      await supabase
        .from("documents")
        .update({ status: "failed" })
        .eq("id", document.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        {
          error:
            "No readable text was found. This PDF may be scanned and require OCR.",
        },
        { status: 422 },
      );
    }

    // 8. Save the extracted text and metadata.
    const { error: saveError } = await supabase
      .from("document_extractions")

      .upsert(
        {
          document_id: document.id,
          user_id: user.id,
          extracted_text: extractedText,
          page_count: result.pages.length,
          character_count: extractedText.length,

          // Preserve individual PDF pages for AI source references.
          page_texts: result.pages.map((page) => ({
            page: page.num,
            text: page.text,
          })),
        },
        { onConflict: "document_id" },
      );

    if (saveError) throw saveError;

    // 9. Mark the document as successfully processed.
    const { error: completedError } = await supabase
      .from("documents")
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
      })
      .eq("id", document.id)
      .eq("user_id", user.id);

    if (completedError) throw completedError;

    return NextResponse.json({
      success: true,
      message: "PDF processed successfully.",
      documentId: document.id,
      fileName: document.file_name,
      pages: result.pages.length,
      characterCount: extractedText.length,
    });
  } catch (error) {
    console.error("Document extraction error:", error);

    // Mark the owned document as failed if processing did not complete.
    if (supabase && ownedDocumentId) {
      const { error: statusError } = await supabase
        .from("documents")
        .update({ status: "failed" })
        .eq("id", ownedDocumentId)
        .eq("user_id", (await supabase.auth.getUser()).data.user?.id);

      if (statusError) {
        console.error("Could not update document status:", statusError);
      }
    }

    return NextResponse.json(
      { error: "Could not process this document. Please try again." },
      { status: 500 },
    );
  } finally {
    await parser?.destroy();
  }
}

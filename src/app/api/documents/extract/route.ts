import { getData } from "pdf-parse/worker";
import { NextResponse } from "next/server";
import { PDFParse } from "pdf-parse";

export const runtime = "nodejs";

// Configure the PDF worker before extracting text.
PDFParse.setWorker(getData());

export async function POST(request: Request) {
  let parser: PDFParse | undefined;

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a PDF file." },
        { status: 400 },
      );
    }

    if (
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Only PDF files are supported." },
        { status: 400 },
      );
    }

    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      return NextResponse.json(
        { error: "The PDF must be between 1 byte and 10 MB." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    parser = new PDFParse({
      data: buffer,
      useSystemFonts: true,
    });

    const result = await parser.getText();
    const text = result.text.trim();

    if (!text) {
      return NextResponse.json(
        {
          error:
            "No readable text was found. This PDF may be scanned and require OCR.",
        },
        { status: 422 },
      );
    }

    return NextResponse.json({
      success: true,
      fileName: file.name,
      pages: result.pages.length,
      characterCount: text.length,
      text,
    });
  } catch (error) {
    console.error("PDF extraction error:", error);

    return NextResponse.json(
      { error: "Could not extract text from this PDF." },
      { status: 500 },
    );
  } finally {
    await parser?.destroy();
  }
}

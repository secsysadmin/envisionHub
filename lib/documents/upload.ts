import "server-only";
import { PDFArray, PDFDict, PDFDocument, PDFName, type PDFObject, PDFStream } from "pdf-lib";
import { AppError } from "@/lib/errors";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const PDF_SIGNATURE = "%PDF-";
const MAX_EXTRA_PAGES = 4;
const UNSAFE_NAMES = ["JS", "JavaScript", "Launch", "EmbeddedFile", "EmbeddedFiles", "RichMedia", "XFA"];

function rejectUpload(message: string): AppError {
  return new AppError({ status: 422, code: "invalid_upload", message });
}

export async function assertSafePdf(
  bytes: Uint8Array,
  minimumPages: number,
): Promise<void> {
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, PDF_SIGNATURE.length));
  if (header !== PDF_SIGNATURE) {
    throw rejectUpload("Choose a PDF file. Photos and other file types can’t be accepted.");
  }
  let document: PDFDocument;
  let pageCount: number;
  try {
    document = await PDFDocument.load(bytes, { updateMetadata: false });
    pageCount = document.getPageCount();
  } catch {
    throw rejectUpload("This PDF is damaged or password-protected. Save an unlocked copy and try again.");
  }
  if (hasUnsafeContent(document)) {
    throw rejectUpload("This PDF contains scripts or attachments. Print it to a new PDF and upload that copy.");
  }
  if (pageCount < minimumPages) {
    throw rejectUpload(`This form has ${minimumPages} pages, but the file has ${pageCount}. Upload every page.`);
  }
  if (pageCount > minimumPages + MAX_EXTRA_PAGES) {
    throw rejectUpload("This file has too many pages. Upload only this form.");
  }
}

function hasUnsafeContent(document: PDFDocument): boolean {
  const unsafeNames = new Set(UNSAFE_NAMES.map((name) => PDFName.of(name)));
  const pending: PDFObject[] = document.context
    .enumerateIndirectObjects()
    .map(([, object]) => object);
  for (let object = pending.pop(); object; object = pending.pop()) {
    if (object instanceof PDFName && unsafeNames.has(object)) return true;
    if (object instanceof PDFStream) pending.push(object.dict);
    if (object instanceof PDFArray) {
      for (const item of object.asArray()) pending.push(item);
    }
    if (object instanceof PDFDict) {
      for (const [key, value] of object.entries()) {
        if (unsafeNames.has(key)) return true;
        pending.push(value);
      }
    }
  }
  return false;
}

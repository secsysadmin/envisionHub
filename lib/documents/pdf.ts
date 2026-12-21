import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import fontkit from "@pdf-lib/fontkit";
import {
  LineCapStyle,
  PDFArray,
  PDFDict,
  PDFDocument,
  type PDFFont,
  PDFName,
  type PDFPage,
  rgb,
} from "pdf-lib";
import {
  buildPrefilledValues,
  type DocumentDefinition,
  type DocumentField,
  type FieldRect,
} from "@/lib/documents/definitions";
import type { DocumentSubmission, Signature } from "@/lib/documents/submission";
import { type FieldErrors, invalidFields } from "@/lib/errors";
import type { RegistrationDetails } from "@/lib/registration/fields";

const TEXT_SIZE = 10;
const MIN_TEXT_SIZE = 6.5;
const SIGNATURE_TEXT_SIZE = 15;
const TEXT_SIZE_STEP = 0.25;
const TEXT_PADDING = 2;
const BASELINE_OFFSET = 4;
const STROKE_WIDTH = 1;
const INK = rgb(0.05, 0.08, 0.3);
const STAMP_COLOR = rgb(0.63, 0.17, 0.17);
const STAMP_SIZE = 8;
const STAMP_TOP_MARGIN = 18;
const FONT_DIRECTORY = path.join(process.cwd(), "lib", "documents", "fonts");

type CompleteDocumentInput = {
  templateBytes: Uint8Array;
  definition: DocumentDefinition;
  details: RegistrationDetails;
  submission: DocumentSubmission;
  signedOn: string;
  title: string;
  metadata: string;
  stamp?: string;
};

export async function createCompletedPdf({
  templateBytes,
  definition,
  details,
  submission,
  signedOn,
  title,
  metadata,
  stamp,
}: CompleteDocumentInput): Promise<Uint8Array> {
  const document = await PDFDocument.load(templateBytes);
  document.registerFontkit(fontkit);
  const [regularBytes, italicBytes] = await Promise.all([
    readFile(path.join(FONT_DIRECTORY, "NotoSans-Regular.ttf")),
    readFile(path.join(FONT_DIRECTORY, "NotoSans-Italic.ttf")),
  ]);
  const regular = await document.embedFont(regularBytes, { subset: true });
  const italic = await document.embedFont(italicBytes, { subset: true });

  removeFormWidgets(document);
  const prefilled = buildPrefilledValues(details, signedOn);
  const errors: FieldErrors = {};

  for (const field of definition.fields) {
    const page = document.getPage(field.page);
    if (field.input === "signature") {
      const signature = submission.signatures[field.signer];
      const problem = drawSignature({ page, rect: field.rect, signature, font: italic });
      if (problem) errors[field.key] = problem;
      continue;
    }
    const text = getFieldText(field, prefilled, submission);
    const problem = drawFittedText({ page, rect: field.rect, text, font: regular, size: TEXT_SIZE });
    if (problem) errors[field.key] = `${field.label}: ${problem}`;
  }
  if (Object.keys(errors).length > 0) throw invalidFields(errors);

  if (stamp) stampPages(document, regular, stamp);
  document.setTitle(title);
  document.setSubject(metadata);
  return document.save();
}

function getFieldText(
  field: Exclude<DocumentField, { input: "signature" }>,
  prefilled: ReturnType<typeof buildPrefilledValues>,
  submission: DocumentSubmission,
): string {
  return field.input === "prefilled"
    ? prefilled[field.value]
    : (submission.answers[field.key] ?? "");
}

function removeFormWidgets(document: PDFDocument): void {
  const subtype = PDFName.of("Subtype");
  const widget = PDFName.of("Widget");
  for (const page of document.getPages()) {
    const annotations = page.node.Annots();
    if (!annotations) continue;
    const retained = PDFArray.withContext(document.context);
    for (const reference of annotations.asArray()) {
      const annotation = document.context.lookup(reference);
      const isWidget =
        annotation instanceof PDFDict && annotation.get(subtype) === widget;
      if (!isWidget) retained.push(reference);
    }
    page.node.set(PDFName.of("Annots"), retained);
  }
  document.catalog.delete(PDFName.of("AcroForm"));
}

type DrawTextInput = {
  page: PDFPage;
  rect: FieldRect;
  text: string;
  font: PDFFont;
  size: number;
};

function drawFittedText({ page, rect, text, font, size }: DrawTextInput): string | null {
  if (!text) return null;
  const supported = new Set(font.getCharacterSet());
  const unsupported = Array.from(text).find(
    (character) => !supported.has(character.codePointAt(0) ?? 0),
  );
  if (unsupported) {
    return `the character “${unsupported}” can’t be printed on this form. Contact the EnVision team for help.`;
  }
  const availableWidth = rect.width - TEXT_PADDING * 2;
  let fittedSize = size;
  while (font.widthOfTextAtSize(text, fittedSize) > availableWidth) {
    fittedSize -= TEXT_SIZE_STEP;
    if (fittedSize < MIN_TEXT_SIZE) return "this is too long to fit on the form.";
  }
  page.drawText(text, {
    x: rect.x + TEXT_PADDING,
    y: rect.y + BASELINE_OFFSET,
    size: fittedSize,
    font,
    color: INK,
  });
  return null;
}

type DrawSignatureInput = {
  page: PDFPage;
  rect: FieldRect;
  signature: Signature;
  font: PDFFont;
};

function drawSignature({ page, rect, signature, font }: DrawSignatureInput): string | null {
  if (signature.kind === "typed") {
    return drawFittedText({ page, rect, text: signature.name, font, size: SIGNATURE_TEXT_SIZE });
  }
  const points = signature.strokes.flat();
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const bounds = (values: number[]) => ({
    min: values.reduce((a, b) => Math.min(a, b)),
    max: values.reduce((a, b) => Math.max(a, b)),
  });
  const horizontal = bounds(xs);
  const vertical = bounds(ys);
  const scale = Math.min(
    (rect.width - TEXT_PADDING * 2) / Math.max(horizontal.max - horizontal.min, 1),
    (rect.height - TEXT_PADDING) / Math.max(vertical.max - vertical.min, 1),
    1,
  );
  for (const stroke of signature.strokes) {
    if (stroke.length === 0) continue;
    const commands = stroke.map(([x, y], index) => {
      const command = index === 0 ? "M" : "L";
      return `${command}${((x - horizontal.min) * scale).toFixed(2)} ${((y - vertical.min) * scale).toFixed(2)}`;
    });
    page.drawSvgPath(commands.join(" "), {
      x: rect.x + TEXT_PADDING,
      y: rect.y + BASELINE_OFFSET / 2 + (vertical.max - vertical.min) * scale,
      borderColor: INK,
      borderWidth: STROKE_WIDTH,
      borderLineCap: LineCapStyle.Round,
    });
  }
  return null;
}

function stampPages(document: PDFDocument, font: PDFFont, stamp: string): void {
  for (const page of document.getPages()) {
    const { width, height } = page.getSize();
    page.drawText(stamp, {
      x: (width - font.widthOfTextAtSize(stamp, STAMP_SIZE)) / 2,
      y: height - STAMP_TOP_MARGIN,
      size: STAMP_SIZE,
      font,
      color: STAMP_COLOR,
    });
  }
}

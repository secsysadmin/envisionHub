import { PDFDocument, type PDFFont, type PDFPage, rgb, StandardFonts } from "pdf-lib";
import {
  type DocumentDefinition,
  PAGE_HEIGHT,
  PAGE_WIDTH,
} from "@/lib/documents/definitions";

const BANNER = "SYNTHETIC DEMONSTRATION - NOT AN OFFICIAL FORM";
const MARGIN = 56;
const BODY_LINES = [
  "This sample page stands in for an official document that has not been supplied.",
  "It contains no legal terms, grants no permission, and creates no obligation.",
  "Use it only to try the registration workflow with fictional information.",
];

type LabelInput = {
  page: PDFPage;
  font: PDFFont;
  definition: DocumentDefinition;
  pageIndex: number;
};

function drawFieldLines({ page, font, definition, pageIndex }: LabelInput): void {
  for (const { label, rect } of definition.fields.filter((field) => field.page === pageIndex)) {
    page.drawLine({
      start: { x: rect.x, y: rect.y },
      end: { x: rect.x + rect.width, y: rect.y },
      thickness: 0.6,
      color: rgb(0.3, 0.3, 0.3),
    });
    page.drawText(label.replaceAll("’", "'"), {
      x: rect.x,
      y: rect.y - 7,
      size: 6,
      font,
      color: rgb(0.35, 0.35, 0.35),
    });
  }
}

export async function createSyntheticTemplate(
  title: string,
  definition: DocumentDefinition,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const heading = await document.embedFont(StandardFonts.TimesRomanBold);
  const body = await document.embedFont(StandardFonts.TimesRoman);
  for (let pageIndex = 0; pageIndex < definition.pageCount; pageIndex += 1) {
    const page = document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    page.drawText(BANNER, { x: MARGIN, y: 740, size: 11, font: heading, color: rgb(0.63, 0.17, 0.17) });
    page.drawText(`Sample ${title}`, { x: MARGIN, y: 700, size: 20, font: heading });
    BODY_LINES.forEach((line, index) => {
      page.drawText(line, { x: MARGIN, y: 665 - index * 18, size: 11, font: body });
    });
    drawFieldLines({ page, font: body, definition, pageIndex });
  }
  return document.save();
}

import { type DocumentKind, isDocumentKind } from "@/lib/documents/kinds";
import { notFound } from "@/lib/errors";

export function requireDocumentKind(value: string): DocumentKind {
  if (!isDocumentKind(value)) throw notFound();
  return value;
}

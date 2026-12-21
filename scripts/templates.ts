import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type postgres from "postgres";
import {
  CURRENT_DEFINITION_KEY,
  CURRENT_EDITION,
  getDocumentDefinition,
} from "@/lib/documents/definitions";
import { DOCUMENT_KINDS, DOCUMENT_LABELS, type DocumentKind } from "@/lib/documents/kinds";
import { sha256 } from "@/lib/tokens";
import { createSyntheticTemplate } from "./synthetic-templates";

const SYNTHETIC_FOLDER = "templates/synthetic";
const SYNTHETIC_VERSION = "Synthetic sample";

type PreparedTemplate = {
  kind: DocumentKind;
  source: "official" | "synthetic";
  versionLabel: string;
  storageKey: string;
  sha256: string;
};

function getPrivateDirectory(): string {
  return path.resolve(process.env.PRIVATE_STORAGE_DIR?.trim() || ".private");
}

async function readOfficialTemplate(kind: DocumentKind): Promise<PreparedTemplate | null> {
  const storageKey = `${CURRENT_EDITION.templateFolder}/${kind.replaceAll("_", "-")}.pdf`;
  let bytes: Buffer;
  try {
    bytes = await readFile(path.join(getPrivateDirectory(), storageKey));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
  const { officialSha256 } = getDocumentDefinition(CURRENT_DEFINITION_KEY, kind);
  const actualSha256 = sha256(bytes);
  if (actualSha256 !== officialSha256) {
    throw new Error(
      `${DOCUMENT_LABELS[kind]} differs from the file its fields were mapped against. Map and review the new version in lib/documents/definitions.ts first.`,
    );
  }
  return { kind, source: "official", versionLabel: CURRENT_EDITION.versionLabel, storageKey, sha256: actualSha256 };
}

async function writeSyntheticTemplate(kind: DocumentKind): Promise<PreparedTemplate> {
  const storageKey = `${SYNTHETIC_FOLDER}/${kind.replaceAll("_", "-")}.pdf`;
  const bytes = await createSyntheticTemplate(
    DOCUMENT_LABELS[kind],
    getDocumentDefinition(CURRENT_DEFINITION_KEY, kind),
  );
  const filePath = path.join(getPrivateDirectory(), storageKey);
  await mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
  await writeFile(filePath, bytes, { mode: 0o600 });
  return { kind, source: "synthetic", versionLabel: SYNTHETIC_VERSION, storageKey, sha256: sha256(bytes) };
}

export async function installDemoTemplates(
  tx: postgres.TransactionSql,
  eventId: string,
): Promise<void> {
  for (const kind of DOCUMENT_KINDS) {
    const template = (await readOfficialTemplate(kind)) ?? (await writeSyntheticTemplate(kind));
    await tx`
      insert into document_templates (
        event_id, kind, definition_key, version_label, source,
        is_upload_allowed, storage_key, sha256
      ) values (
        ${eventId}, ${kind}, ${CURRENT_DEFINITION_KEY}, ${template.versionLabel},
        ${template.source}, true, ${template.storageKey}, ${template.sha256}
      )`;
    console.log(`${DOCUMENT_LABELS[kind]}: ${template.versionLabel} (not approved for real use)`);
  }
}

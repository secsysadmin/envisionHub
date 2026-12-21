import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { getConfig } from "@/lib/config";
import { ConfigurationError } from "@/lib/errors";
import { sha256 } from "@/lib/tokens";

const STORAGE_KEY_PATTERN = /^[a-z0-9-]+(\/[a-z0-9-]+)*\.pdf$/;

function resolveLocalPath(storageKey: string): string {
  const { isDemo, privateDirectory } = getConfig();
  if (!isDemo) {
    throw new ConfigurationError(
      "Approved private document storage has not been configured",
    );
  }
  if (!STORAGE_KEY_PATTERN.test(storageKey)) {
    throw new Error("Invalid storage key");
  }
  return path.join(privateDirectory, storageKey);
}

export function isPrivateStorageConfigured(): boolean {
  return getConfig().isDemo;
}

export async function savePrivatePdf(
  folder: string,
  bytes: Uint8Array,
): Promise<{ storageKey: string; sha256: string; byteSize: number }> {
  const storageKey = `${folder}/${randomUUID()}.pdf`;
  const filePath = resolveLocalPath(storageKey);
  await mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
  await writeFile(filePath, bytes, { flag: "wx", mode: 0o600 });
  return { storageKey, sha256: sha256(bytes), byteSize: bytes.byteLength };
}

export async function readPrivatePdf(
  storageKey: string,
  expectedSha256: string,
): Promise<Uint8Array> {
  const bytes = await readFile(resolveLocalPath(storageKey));
  if (sha256(bytes) !== expectedSha256) {
    throw new Error("Stored document failed its integrity check");
  }
  return new Uint8Array(bytes);
}

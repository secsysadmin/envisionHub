import "server-only";
import { createHash, randomBytes, randomInt } from "node:crypto";

const TOKEN_BYTES = 32;
const REFERENCE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const REFERENCE_GROUPS = 2;
const REFERENCE_GROUP_LENGTH = 4;

export function createToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function sha256(value: string | Uint8Array): string {
  return createHash("sha256").update(value).digest("hex");
}

export function createReference(): string {
  const groups = Array.from({ length: REFERENCE_GROUPS }, () =>
    Array.from(
      { length: REFERENCE_GROUP_LENGTH },
      () => REFERENCE_ALPHABET[randomInt(REFERENCE_ALPHABET.length)],
    ).join(""),
  );
  return `EV-${groups.join("-")}`;
}

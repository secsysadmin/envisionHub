import "server-only";
import path from "node:path";
import { ConfigurationError } from "@/lib/errors";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const DEFAULT_PRIVATE_DIRECTORY = ".private";

export type EmailTransport =
  | { kind: "demo_outbox" }
  | { kind: "ses"; region: string; from: string };

export type AppConfig = {
  isDemo: boolean;
  databaseUrl: string;
  appOrigin: string;
  privateDirectory: string;
  email: EmailTransport;
};

function requireVariable(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new ConfigurationError(`${name} is not configured`);
  return value;
}

export function isLoopbackUrl(value: string): boolean {
  try {
    return LOOPBACK_HOSTS.has(new URL(value).hostname);
  } catch {
    return false;
  }
}

function readOrigin(): string {
  const value = requireVariable("APP_ORIGIN");
  if (!URL.canParse(value)) {
    throw new ConfigurationError("APP_ORIGIN must be an absolute URL");
  }
  return new URL(value).origin;
}

function readDemoConfig(databaseUrl: string, appOrigin: string): AppConfig {
  if (process.env.VERCEL) {
    throw new ConfigurationError("Demo mode cannot run on a hosted deployment");
  }
  if (!isLoopbackUrl(databaseUrl) || !isLoopbackUrl(appOrigin)) {
    throw new ConfigurationError(
      "Demo mode requires DATABASE_URL and APP_ORIGIN to use a loopback host",
    );
  }
  return {
    isDemo: true,
    databaseUrl,
    appOrigin,
    privateDirectory: resolvePrivateDirectory(),
    email: { kind: "demo_outbox" },
  };
}

function resolvePrivateDirectory(): string {
  return path.resolve(
    /* turbopackIgnore: true */ process.cwd(),
    process.env.PRIVATE_STORAGE_DIR?.trim() || DEFAULT_PRIVATE_DIRECTORY,
  );
}

export function isDemoMode(): boolean {
  return process.env.ENVISION_DEMO_MODE === "true";
}

export function getConfig(): AppConfig {
  const databaseUrl = requireVariable("DATABASE_URL");
  const appOrigin = readOrigin();
  if (isDemoMode()) return readDemoConfig(databaseUrl, appOrigin);

  if (!appOrigin.startsWith("https://")) {
    throw new ConfigurationError("APP_ORIGIN must use https outside demo mode");
  }
  return {
    isDemo: false,
    databaseUrl,
    appOrigin,
    privateDirectory: resolvePrivateDirectory(),
    email: {
      kind: "ses",
      region: requireVariable("SES_REGION"),
      from: requireVariable("EMAIL_FROM"),
    },
  };
}

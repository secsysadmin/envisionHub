"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { sendJson } from "@/lib/api-client";
import type { FieldErrors } from "@/lib/errors";

export function useStaffAction(url: string) {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function run(body: Record<string, unknown> = {}): Promise<boolean> {
    setIsPending(true);
    setProblem(undefined);
    setFieldErrors({});
    const result = await sendJson(url, { body });
    setIsPending(false);
    if (result.isOk) {
      router.refresh();
      return true;
    }
    setFieldErrors(result.fieldErrors);
    setProblem(result.message);
    return false;
  }

  return { run, isPending, problem, fieldErrors };
}

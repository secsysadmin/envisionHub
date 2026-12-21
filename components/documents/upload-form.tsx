"use client";

import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import { CheckboxField } from "@/components/field";
import { uploadPdf } from "@/lib/api-client";
import { UPLOAD_ATTESTATION } from "@/lib/documents/submission";
import styles from "./upload-form.module.css";

type UploadFormProps = { baseUrl: string; onUploaded: () => void };

export function UploadForm({ baseUrl, onUploaded }: UploadFormProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isAttested, setIsAttested] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!file || !isAttested) {
      setProblem(file ? "Confirm the statement before uploading." : "Choose the signed PDF first.");
      return;
    }
    setProblem(undefined);
    setIsPending(true);
    const result = await uploadPdf(`${baseUrl}/upload`, file);
    setIsPending(false);
    if (result.isOk) onUploaded();
    else setProblem(result.message);
  }

  return (
    <details className={styles.upload}>
      <summary>Already have a signed copy?</summary>
      <form onSubmit={handleSubmit} className={styles.form}>
        <p>
          <a href={`${baseUrl}/template`} download>Download the blank form</a>, sign it on paper, then upload a PDF of every page. Staff review uploads before confirming a registration.
        </p>
        {problem ? <ErrorSummary message={problem} /> : null}
        <label className={styles.file}>
          Signed PDF, up to 4 MB
          <input
            type="file"
            accept="application/pdf"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </label>
        <CheckboxField
          id="isUploadAttested"
          label={UPLOAD_ATTESTATION}
          isChecked={isAttested}
          onChange={setIsAttested}
        />
        <div>
          <Button type="submit" variant="secondary" isPending={isPending} pendingLabel="Uploading…">Upload signed form</Button>
        </div>
      </form>
    </details>
  );
}

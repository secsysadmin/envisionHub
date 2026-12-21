"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import { ErrorSummary } from "@/components/error-summary";
import { SelectField, TextField } from "@/components/field";
import { StatusTag } from "@/components/status-tag";
import { readFailure, sendJson } from "@/lib/api-client";
import {
  DOCUMENT_KINDS,
  DOCUMENT_LABELS,
  DOCUMENT_STATUS_LABELS,
} from "@/lib/documents/kinds";
import { formatDateTime } from "@/lib/format";
import {
  PAYMENT_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  REGISTRATION_STATUSES,
} from "@/lib/registration/status";
import type { StaffListResult } from "@/types/staff";
import styles from "./registration-table.module.css";

type RegistrationTableProps = { initialResult: StaffListResult; canExport: boolean };

const EMPTY_FILTERS = { search: "", status: "", attention: "" };
const EXPORT_FILE_NAMES = {
  registrations: "envision-registrations.csv",
  event_day: "envision-event-day.csv",
};
const STATUS_OPTIONS = REGISTRATION_STATUSES.map((status) => ({
  value: status,
  label: REGISTRATION_STATUS_LABELS[status],
}));
const ATTENTION_OPTIONS = [
  { value: "payment_reported", label: "Payments to verify" },
  { value: "documents_review", label: "Uploads to review" },
  { value: "forms_missing", label: "Forms or review not finished" },
];

export function RegistrationTable({ initialResult, canExport }: RegistrationTableProps) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [result, setResult] = useState(initialResult);
  const [problem, setProblem] = useState<string>();
  const [isPending, setIsPending] = useState(false);

  async function load(nextFilters: typeof EMPTY_FILTERS, page: number) {
    setIsPending(true);
    setProblem(undefined);
    const response = await sendJson("/api/staff/registrations/search", {
      body: { ...nextFilters, page },
    });
    setIsPending(false);
    if (response.isOk) {
      setResult(response.data as StaffListResult);
      setAppliedFilters(nextFilters);
    } else {
      setProblem(response.message);
    }
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void load(filters, 1);
  }

  function handleClear() {
    setFilters(EMPTY_FILTERS);
    void load(EMPTY_FILTERS, 1);
  }

  async function handleExport(kind: keyof typeof EXPORT_FILE_NAMES) {
    setProblem(undefined);
    const response = await fetch("/api/staff/registrations/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...appliedFilters, kind }),
    }).catch(() => null);
    if (!response?.ok) {
      setProblem(response ? (await readFailure(response)).message : "We couldn’t reach the server. Try again.");
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = EXPORT_FILE_NAMES[kind];
    link.click();
    URL.revokeObjectURL(url);
  }

  const hasFilters = Object.values(appliedFilters).some(Boolean);
  return (
    <div className={styles.workspace}>
      <div className={styles.heading}>
        <h1>Registrations</h1>
        {canExport ? (
          <div className="actions">
            <Button variant="secondary" onClick={() => handleExport("registrations")} disabled={result.total === 0}>
              Export {hasFilters ? "these results" : "all"} as CSV
            </Button>
            <Button variant="secondary" onClick={() => handleExport("event_day")} disabled={result.total === 0}>
              Export event-day list
            </Button>
          </div>
        ) : null}
      </div>
      <form className={styles.filters} onSubmit={handleSearch} role="search">
        <TextField
          id="search"
          type="search"
          label="Participant, guardian, email, or reference"
          value={filters.search}
          onChange={(event) => setFilters({ ...filters, search: event.target.value })}
          required={false}
          autoComplete="off"
        />
        <SelectField
          id="status"
          label="Status"
          placeholder="Any status"
          options={STATUS_OPTIONS}
          value={filters.status}
          required={false}
          onChange={(event) => setFilters({ ...filters, status: event.target.value })}
        />
        <SelectField
          id="attention"
          label="Needs attention"
          placeholder="Anything"
          options={ATTENTION_OPTIONS}
          value={filters.attention}
          required={false}
          onChange={(event) => setFilters({ ...filters, attention: event.target.value })}
        />
        <div className="actions">
          <Button type="submit" isPending={isPending} pendingLabel="Searching…">
            <Search aria-hidden size={18} />
            Search
          </Button>
          {hasFilters ? <Button variant="quiet" onClick={handleClear}>Clear</Button> : null}
        </div>
      </form>
      {canExport ? (
        <p className="muted">The event-day list includes health, medication, and pickup details. Share it only with staff who need it.</p>
      ) : null}
      {problem ? <ErrorSummary message={problem} /> : null}
      <p role="status" className="numeric">
        {result.total} {result.total === 1 ? "registration" : "registrations"}
      </p>
      {result.rows.length > 0 ? (
        <div className={styles.scroll} tabIndex={0} role="region" aria-label="Registrations table">
          <table>
            <thead>
              <tr>
                <th scope="col">Participant</th>
                <th scope="col">Guardian</th>
                <th scope="col">Registration</th>
                <th scope="col">Forms</th>
                <th scope="col">Payment</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <Link href={`/staff/registrations/${row.id}`}>{row.participantName || "Name not entered"}</Link>
                    <span className="numeric">{row.reference}</span>
                  </th>
                  <td>{row.guardianName || "Not entered"}</td>
                  <td><StatusTag status={row.status} label={REGISTRATION_STATUS_LABELS[row.status]} /></td>
                  <td>
                    <ul>
                      {DOCUMENT_KINDS.map((kind) => {
                        const status = row.documentStatuses[kind] ?? "incomplete";
                        return (
                          <li key={kind}>
                            <span>{DOCUMENT_LABELS[kind]}</span>
                            <StatusTag status={status} label={DOCUMENT_STATUS_LABELS[status]} />
                          </li>
                        );
                      })}
                    </ul>
                  </td>
                  <td><StatusTag status={row.paymentStatus} label={PAYMENT_STATUS_LABELS[row.paymentStatus]} /></td>
                  <td className="numeric">{formatDateTime(new Date(row.updatedAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>{hasFilters ? "No registrations match. Try fewer filters." : "No registrations yet. They’ll appear here as guardians start them."}</p>
      )}
      {result.pageCount > 1 ? (
        <nav aria-label="Pages" className="actions">
          <Button variant="secondary" disabled={isPending || result.page <= 1} onClick={() => load(appliedFilters, result.page - 1)}>Previous</Button>
          <p className="numeric">Page {result.page} of {result.pageCount}</p>
          <Button variant="secondary" disabled={isPending || result.page >= result.pageCount} onClick={() => load(appliedFilters, result.page + 1)}>Next</Button>
        </nav>
      ) : null}
    </div>
  );
}

"use client";

import { type PointerEvent, useRef, useState } from "react";
import { Button } from "@/components/button";
import { type Point, type Signature, SIGNATURE_CANVAS } from "@/lib/documents/submission";
import fieldStyles from "@/components/field.module.css";
import styles from "./signature-field.module.css";

const MIN_POINT_DISTANCE = 2;

type SignatureFieldProps = {
  id: string;
  label: string;
  signerName: string;
  value: Signature | null;
  error?: string;
  onChange: (signature: Signature | null) => void;
};

export function SignatureField({ id, label, signerName, value, error, onChange }: SignatureFieldProps) {
  const [method, setMethod] = useState<Signature["kind"]>("typed");
  const typedName = value?.kind === "typed" ? value.name : "";
  const strokes = value?.kind === "drawn" ? value.strokes : [];
  const errorId = error ? `${id}-error` : undefined;

  function changeMethod(nextMethod: Signature["kind"]) {
    setMethod(nextMethod);
    onChange(null);
  }

  return (
    <fieldset className={styles.signature} data-invalid={Boolean(error)}>
      <legend>{label}</legend>
      <p className="muted">{signerName} signs here.{method === "typed" ? " Type the full name as shown." : ""}</p>
      <div className={styles.methods}>
        {(["typed", "drawn"] as const).map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={`${id}-method`}
              checked={method === option}
              onChange={() => changeMethod(option)}
            />
            {option === "typed" ? "Type" : "Draw"}
          </label>
        ))}
      </div>
      {method === "typed" ? (
        <input
          id={id}
          className={styles.typed}
          aria-label={`${label}: type ${signerName}`}
          aria-invalid={Boolean(error)}
          aria-describedby={errorId}
          autoComplete="off"
          value={typedName}
          onChange={(event) => onChange({ kind: "typed", name: event.target.value })}
        />
      ) : (
        <SignaturePad
          id={id}
          label={label}
          errorId={errorId}
          strokes={strokes}
          onChange={(nextStrokes) =>
            onChange(nextStrokes.length > 0 ? { kind: "drawn", strokes: nextStrokes } : null)
          }
        />
      )}
      {error ? <p id={errorId} className={fieldStyles.error}>{error}</p> : null}
    </fieldset>
  );
}

type SignaturePadProps = {
  id: string;
  label: string;
  errorId?: string;
  strokes: Point[][];
  onChange: (strokes: Point[][]) => void;
};

function SignaturePad({ id, label, errorId, strokes, onChange }: SignaturePadProps) {
  const activePointer = useRef<number | null>(null);

  function readPoint(event: PointerEvent<HTMLDivElement>): Point {
    const bounds = event.currentTarget.getBoundingClientRect();
    const scale = (offset: number, size: number, limit: number) =>
      Math.round(Math.min(Math.max(offset / size, 0), 1) * limit);
    return [
      scale(event.clientX - bounds.left, bounds.width, SIGNATURE_CANVAS.width),
      scale(event.clientY - bounds.top, bounds.height, SIGNATURE_CANVAS.height),
    ];
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (activePointer.current !== null) return;
    activePointer.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    onChange([...strokes, [readPoint(event)]]);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const stroke = strokes.at(-1);
    if (activePointer.current !== event.pointerId || !stroke) return;
    const point = readPoint(event);
    const previous = stroke.at(-1);
    const distance = previous
      ? Math.hypot(point[0] - previous[0], point[1] - previous[1])
      : Infinity;
    if (distance >= MIN_POINT_DISTANCE) onChange([...strokes.slice(0, -1), [...stroke, point]]);
  }

  function handlePointerEnd(event: PointerEvent<HTMLDivElement>) {
    if (activePointer.current === event.pointerId) activePointer.current = null;
  }

  return (
    <div className={styles.padArea}>
      <div
        id={id}
        className={styles.pad}
        role="img"
        tabIndex={-1}
        aria-label={`${label}: ${strokes.length > 0 ? "drawn" : "draw here, or choose Type to use a keyboard"}`}
        aria-describedby={errorId}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <svg viewBox={`0 0 ${SIGNATURE_CANVAS.width} ${SIGNATURE_CANVAS.height}`} aria-hidden>
          {strokes.map((stroke, index) => (
            <polyline key={index} points={stroke.map((point) => point.join(",")).join(" ")} />
          ))}
        </svg>
      </div>
      <Button variant="quiet" onClick={() => onChange([])} disabled={strokes.length === 0}>Clear</Button>
    </div>
  );
}

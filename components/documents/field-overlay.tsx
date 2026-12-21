import type { CSSProperties } from "react";
import {
  type DocumentField,
  type FieldRect,
  PAGE_HEIGHT,
  PAGE_WIDTH,
} from "@/lib/documents/definitions";
import { type Signature, SIGNATURE_CANVAS } from "@/lib/documents/submission";
import styles from "./field-overlay.module.css";

const TEXT_SIZE = 10;
const SIGNATURE_TEXT_SIZE = 15;
const AVERAGE_CHARACTER_WIDTH = 0.56;

export type OverlayValue = { text: string } | { signature: Signature | null };

type FieldOverlayProps = {
  fields: readonly DocumentField[];
  getValue: (field: DocumentField) => OverlayValue;
};

export function FieldOverlay({ fields, getValue }: FieldOverlayProps) {
  return (
    <div className={styles.overlay} aria-hidden>
      {fields.map((field) => {
        const value = getValue(field);
        const signature = "signature" in value ? value.signature : null;
        const text = "text" in value ? value.text : signature?.kind === "typed" ? signature.name : "";
        const isDrawn = signature?.kind === "drawn" && signature.strokes.length > 0;
        const baseSize = field.input === "signature" ? SIGNATURE_TEXT_SIZE : TEXT_SIZE;
        const isAwaitingInput = field.input !== "prefilled" && !text && !isDrawn;
        return (
          <div
            key={field.key}
            className={styles.field}
            data-awaiting={isAwaitingInput && field.input !== "text"}
            data-signature={field.input === "signature"}
            style={createPosition(field.rect, fitTextSize(text, field.rect, baseSize))}
          >
            {isDrawn && signature.kind === "drawn" ? (
              <svg viewBox={`0 0 ${SIGNATURE_CANVAS.width} ${SIGNATURE_CANVAS.height}`} preserveAspectRatio="xMinYMax meet">
                {signature.strokes.map((stroke, index) => (
                  <polyline key={index} points={stroke.map((point) => point.join(",")).join(" ")} />
                ))}
              </svg>
            ) : (
              text
            )}
          </div>
        );
      })}
    </div>
  );
}

function fitTextSize(text: string, rect: FieldRect, baseSize: number): number {
  if (!text) return baseSize;
  return Math.min(baseSize, rect.width / (text.length * AVERAGE_CHARACTER_WIDTH));
}

function createPosition(rect: FieldRect, textSize: number): CSSProperties {
  const position: Record<`--${string}`, string> = {
    "--left": `${(rect.x / PAGE_WIDTH) * 100}%`,
    "--bottom": `${(rect.y / PAGE_HEIGHT) * 100}%`,
    "--width": `${(rect.width / PAGE_WIDTH) * 100}%`,
    "--height": `${(rect.height / PAGE_HEIGHT) * 100}%`,
    "--text-size": `${(textSize / PAGE_WIDTH) * 100}cqw`,
  };
  return position as CSSProperties;
}

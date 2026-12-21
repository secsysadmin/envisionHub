import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import styles from "./field.module.css";

type FieldProps = {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  isOptional?: boolean;
};

type FieldFrameProps = FieldProps & { children: ReactNode };

function describedBy({ id, hint, error }: FieldProps): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function FieldFrame({ id, label, hint, error, isOptional, children }: FieldFrameProps) {
  return (
    <div className={styles.field} data-invalid={Boolean(error)}>
      <label htmlFor={id}>
        {label}
        {isOptional ? <span className={styles.optional}> (optional)</span> : null}
      </label>
      {hint ? <p id={`${id}-hint`} className={styles.hint}>{hint}</p> : null}
      {children}
      {error ? <p id={`${id}-error`} className={styles.error}>{error}</p> : null}
    </div>
  );
}

type TextFieldProps = FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "id">;

export function TextField({
  id,
  label,
  hint,
  error,
  isOptional,
  required = !isOptional,
  ...props
}: TextFieldProps) {
  const field = { id, label, hint, error, isOptional };
  return (
    <FieldFrame {...field}>
      <input
        {...props}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(field)}
      />
    </FieldFrame>
  );
}

type TextAreaFieldProps = FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">;

export function TextAreaField({
  id,
  label,
  hint,
  error,
  isOptional,
  required = !isOptional,
  ...props
}: TextAreaFieldProps) {
  const field = { id, label, hint, error, isOptional };
  return (
    <FieldFrame {...field}>
      <textarea
        rows={3}
        {...props}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(field)}
      />
    </FieldFrame>
  );
}

type SelectFieldProps = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
    options: readonly { value: string; label: string }[];
    placeholder?: string;
  };

export function SelectField({
  id,
  label,
  hint,
  error,
  isOptional,
  options,
  placeholder,
  required = !isOptional,
  ...props
}: SelectFieldProps) {
  const field = { id, label, hint, error, isOptional };
  return (
    <FieldFrame {...field}>
      <select
        {...props}
        id={id}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(field)}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </FieldFrame>
  );
}

type CheckboxFieldProps = {
  id: string;
  label: string;
  error?: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
};

export function CheckboxField({ id, label, error, isChecked, onChange }: CheckboxFieldProps) {
  return (
    <div className={styles.field} data-invalid={Boolean(error)}>
      <div className={styles.checkbox}>
        <input
          type="checkbox"
          id={id}
          checked={isChecked}
          onChange={(event) => onChange(event.target.checked)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <label htmlFor={id}>{label}</label>
      </div>
      {error ? <p id={`${id}-error`} className={styles.error}>{error}</p> : null}
    </div>
  );
}

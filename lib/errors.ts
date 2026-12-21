export type FieldErrors = Record<string, string>;

type AppErrorOptions = {
  status: number;
  code: string;
  message: string;
  fieldErrors?: FieldErrors;
};

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;

  constructor({ status, code, message, fieldErrors }: AppErrorOptions) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

export function notFound(): AppError {
  return new AppError({
    status: 404,
    code: "not_found",
    message: "We couldn’t find that record.",
  });
}

export function conflict(code: string, message: string): AppError {
  return new AppError({ status: 409, code, message });
}

export function invalidFields(fieldErrors: FieldErrors): AppError {
  return new AppError({
    status: 422,
    code: "invalid_fields",
    message: "Some answers need attention.",
    fieldErrors,
  });
}

export function badRequest(message: string): AppError {
  return new AppError({ status: 400, code: "bad_request", message });
}

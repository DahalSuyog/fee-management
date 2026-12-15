import { ApiError } from "./api";

export interface FormErrors {
  /** Messages that don't belong to a single field (409s, business rules...). */
  general: string[];
  /** Messages for a field, keyed by the field name the API used. */
  fields: Record<string, string>;
}

export const NO_ERRORS: FormErrors = { general: [], fields: {} };

/**
 * Splits an API error into per-field messages and general ones. Validation
 * messages start with the property name ("guardianPhone must be ..."), so a
 * message whose first word is one of `fields` is shown next to that field.
 */
export function toFormErrors(
  error: unknown,
  fields: readonly string[] = [],
): FormErrors {
  if (!(error instanceof ApiError)) {
    return {
      general: [
        error instanceof Error ? error.message : "Something went wrong",
      ],
      fields: {},
    };
  }

  const result: FormErrors = { general: [], fields: {} };
  for (const message of error.messages) {
    const [first, ...rest] = message.split(" ");
    if (fields.includes(first) && rest.length > 0) {
      const text = rest.join(" ");
      result.fields[first] ??= text.charAt(0).toUpperCase() + text.slice(1);
    } else {
      result.general.push(message);
    }
  }
  return result;
}

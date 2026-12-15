import { RockAPIError } from './error-types';

export const FORM_ERROR_MESSAGE = 'Something went wrong. Please try again.';

/**
 * Logs a failed form submission without its message. Rock error messages carry
 * Rock URLs, `$filter` strings and form values (names, emails, addresses).
 */
export function logFormError(route: string, error: unknown): void {
  const name = error instanceof Error ? error.name : typeof error;
  const status = error instanceof RockAPIError ? error.statusCode : undefined;
  console.error(`[${route}] submission failed`, { name, status });
}

/**
 * Reads a form's option list (campuses, defined values) for a form loader.
 *
 * Form modals load these with `fetcher.load`, and a modal in the root layout
 * (the footer) owns its fetcher at the root route, so a thrown loader error
 * replaces the whole page. A failed read logs and returns `[]` instead, so the
 * form still opens.
 */
export const readFormOptions = async <T>(
  label: string,
  read: () => Promise<T[]>,
): Promise<T[]> => {
  try {
    const rows = await read();
    return Array.isArray(rows) ? rows : [];
  } catch (error) {
    // Rock v2 search errors carry the method, endpoint and status only.
    console.error(
      `Form options read failed (${label}):`,
      error instanceof Error ? error.message : 'unknown error',
    );
    return [];
  }
};

/** An id of the platform's directory: a UUID, of whichever kind. */
const SUBJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

/**
 * Whether `id` is an id of the platform's directory.
 * @param id The id to check.
 * @returns `true` for a UUID.
 */
export function isSubjectId(id: string): boolean {
  return SUBJECT_ID.test(id);
}

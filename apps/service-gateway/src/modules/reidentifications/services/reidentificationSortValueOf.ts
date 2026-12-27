import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";

/**
 * The cursor value of a re-identification for a sort field of `listReidentifications`.
 *
 * @param view - The re-identification on the page's edge.
 * @param field - The sort field: `createdAt`, or any other for the re-identification's ID.
 * @returns The creation time as an ISO 8601 string for `createdAt`, otherwise the re-identification's ID.
 */
export function reidentificationSortValueOf(view: IReidentificationView, field: string): string {
  return field === "createdAt" ? view.reidentification.createdAt.toISOString() : view.reidentification.id;
}

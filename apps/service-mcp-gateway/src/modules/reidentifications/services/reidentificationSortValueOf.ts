import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";

/** The cursor value of a re-identification for a sort field of `listReidentifications`. */
export function reidentificationSortValueOf(view: IReidentificationView, field: string): string {
  return field === "createdAt" ? view.reidentification.createdAt.toISOString() : view.reidentification.id;
}

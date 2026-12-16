import type { IRecommendationDialog } from "./IRecommendationDialog.ts";

/** The state of the dialog that applies a recommendation. */
export interface IRecommendationDialogProps {
  /** The state of the dialog, from `useRecommendationDialog`. */
  readonly dialog: IRecommendationDialog;
}

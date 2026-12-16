import type { FormEvent } from "react";
import type { IRecommendationDialog } from "../interfaces/IRecommendationDialog.ts";
import type { IRecommendationProps } from "../interfaces/IRecommendationProps.ts";
import { recommendationGrantOf } from "../services/recommendationGrantOf.ts";
import { useGranteeChoice } from "./useGranteeChoice.ts";
import { useRecommendationConfirmation } from "./useRecommendationConfirmation.ts";

/**
 * The state of the dialog that applies one recommendation to a team or
 * user, closed at first. While it is open it keeps the recommendation it
 * was opened for.
 * @param props The server, the recommendation and the version of the recommendations.
 * @returns What the dialog shows, who is chosen, the request, and how to change them.
 */
export function useRecommendationDialog(props: IRecommendationProps): IRecommendationDialog {
  const grantee = useGranteeChoice();
  const { confirming, shown, description, apply, setOpen } = useRecommendationConfirmation(props);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    grantee.setSubmitted(true);
    const { subject } = grantee;
    if (subject === undefined || subject.type === "service_account" || confirming === undefined) return;
    apply.mutate({
      grant: recommendationGrantOf(confirming.recommendation, subject, grantee.includeSubteams),
      etag: confirming.etag,
    });
  };
  const onOpenChange = (next: boolean) => {
    if (apply.isPending) return;
    grantee.clear();
    setOpen(next);
  };
  return {
    ...grantee,
    shown,
    description,
    open: confirming !== undefined,
    onOpenChange,
    cancel: () => setOpen(false),
    apply,
    submit,
  };
}

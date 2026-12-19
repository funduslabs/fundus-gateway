import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import { type FormEvent, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IReidentificationDecision } from "../interfaces/IReidentificationDecision.ts";
import type { IReidentificationOutcome } from "../interfaces/IReidentificationOutcome.ts";
import { useDecideReidentification } from "./useDecideReidentification.ts";

/**
 * The state of the second person's decision on a re-identification
 * request: which dialog is open, the comment both outcomes need, and the
 * request that decides it.
 * @param request The request to decide.
 * @returns The state of the decision.
 */
export function useReidentificationDecision(request: IReidentification): IReidentificationDecision {
  const i18n = useI18n();
  const [outcome, setOutcome] = useState<IReidentificationOutcome | undefined>(undefined);
  const [comment, setComment] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const decide = useDecideReidentification({
    reidentificationId: request.id,
    onDecided: () => setOutcome(undefined),
  });
  const trimmed = comment.trim();
  const commentError =
    isSubmitted && trimmed === "" ? i18n.t("pages.reidentifications.detail.commentRequired") : undefined;
  const open = (kind: IReidentificationOutcome) => {
    decide.reset();
    setComment("");
    setIsSubmitted(false);
    setOutcome(kind);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (outcome === undefined || trimmed === "") return;
    decide.mutate({ kind: outcome, reason: trimmed });
  };
  return { outcome, setOutcome, comment, setComment, commentError, decide, open, submit };
}

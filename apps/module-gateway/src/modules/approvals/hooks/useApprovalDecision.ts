import type { IApproval } from "@fundusstack/gateway-sdk";
import { useUsageFlow } from "@fundusstack/module-sdk";
import { type FormEvent, useRef, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IApprovalOutcome } from "../interfaces/IApprovalOutcome.ts";
import type { IApprovalDecision } from "../interfaces/IApprovalDecision.ts";
import { approvalReasonRequired } from "../services/approvalReasonRequired.ts";
import { useDecideApproval } from "./useDecideApproval.ts";

/**
 * The state of a decision on a request: which dialog is open, the reason
 * and whether the request's policy requires one, and the request that
 * decides it.
 * @param approval The request to decide.
 * @returns The state of the decision.
 */
export function useApprovalDecision(approval: IApproval): IApprovalDecision {
  const i18n = useI18n();
  const [outcome, setOutcome] = useState<IApprovalOutcome | undefined>(undefined);
  // The button that opened the dialog, which gets the focus back when it closes (Radix restores it only to a trigger).
  const opener = useRef<HTMLButtonElement | null>(null);
  const [reason, setReason] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const flow = useUsageFlow({ flow: "decide_approval", isOpen: outcome !== undefined });
  const onDecided = () => setOutcome(undefined);
  const decide = useDecideApproval({ approvalId: approval.id, onDecided, flow });
  const isReasonRequired = approvalReasonRequired(approval, outcome);
  const isReasonMissing = isReasonRequired && reason.trim() === "";
  const open = (kind: IApprovalOutcome, button: HTMLButtonElement) => {
    opener.current = button;
    decide.reset();
    setReason("");
    setIsSubmitted(false);
    setOutcome(kind);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setIsSubmitted(true);
    if (outcome === undefined || isReasonMissing) return flow.fail();
    decide.mutate({ kind: outcome, text: reason.trim() });
  };
  return {
    outcome,
    setOutcome,
    opener,
    reason,
    setReason,
    isReasonRequired,
    reasonError: isSubmitted && isReasonMissing ? i18n.t("pages.approvals.detail.reasonRequired") : undefined,
    decide,
    open,
    submit,
  };
}

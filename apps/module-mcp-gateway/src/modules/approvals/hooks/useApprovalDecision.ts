import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import { type FormEvent, useRef, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ApprovalOutcome } from "../interfaces/ApprovalOutcome.ts";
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
  const [outcome, setOutcome] = useState<ApprovalOutcome | undefined>(undefined);
  // The button that opened the dialog, which gets the focus back when it closes (Radix restores it only to a trigger).
  const opener = useRef<HTMLButtonElement | null>(null);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const decide = useDecideApproval({ approvalId: approval.id, onDecided: () => setOutcome(undefined) });
  const reasonRequired = approvalReasonRequired(approval, outcome);
  const reasonError =
    submitted && reasonRequired && reason.trim() === ""
      ? i18n.t("pages.approvals.detail.reasonRequired")
      : undefined;
  const open = (kind: ApprovalOutcome, button: HTMLButtonElement) => {
    opener.current = button;
    decide.reset();
    setReason("");
    setSubmitted(false);
    setOutcome(kind);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (outcome === undefined || (reasonRequired && reason.trim() === "")) return;
    decide.mutate({ kind: outcome, text: reason.trim() });
  };
  return {
    outcome,
    setOutcome,
    opener,
    reason,
    setReason,
    reasonRequired,
    reasonError,
    decide,
    open,
    submit,
  };
}

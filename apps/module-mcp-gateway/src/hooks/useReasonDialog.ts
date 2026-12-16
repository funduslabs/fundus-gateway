import { useState } from "react";
import type { IReasonDialog } from "../interfaces/IReasonDialog.ts";

/**
 * The state of a dialog that asks for a reason, closed and empty at first.
 * @returns Whether it is open, the reason, whether it was submitted, and their setters.
 */
export function useReasonDialog(): IReasonDialog {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  return { open, setOpen, reason, setReason, submitted, setSubmitted };
}

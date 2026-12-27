import { useState } from "react";
import type { IReasonDialog } from "../interfaces/IReasonDialog.ts";

/**
 * The state of a dialog that asks for a reason, closed and empty at first.
 * @returns Whether it is open, the reason, whether it was submitted, and their setters.
 */
export function useReasonDialog(): IReasonDialog {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  return { isOpen, setIsOpen, reason, setReason, isSubmitted, setIsSubmitted };
}

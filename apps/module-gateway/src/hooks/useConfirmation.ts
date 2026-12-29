import { useState } from "react";
import type { IConfirmation } from "../interfaces/IConfirmation.ts";

/**
 * The state of a confirmation that switches something on or off. It keeps
 * what it was opened for while its dialog closes: with the changed target
 * the closing dialog would offer the opposite change in the same place, and
 * the second click of a double click would undo the first.
 * @param current What the confirmation is opened for, as it is now.
 * @returns Whether it is open, what it was opened for, and how to open and close it.
 */
export function useConfirmation<TTarget extends object>(current: TTarget): IConfirmation<TTarget> {
  const [isOpen, setIsOpen] = useState(false);
  const [target, setTarget] = useState(current);
  const open = () => {
    setTarget(current);
    setIsOpen(true);
  };
  return { isOpen, target, open, close: () => setIsOpen(false) };
}

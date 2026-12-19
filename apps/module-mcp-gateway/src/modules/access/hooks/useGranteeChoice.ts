import { useState } from "react";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import type { IGranteeChoice } from "../interfaces/IGranteeChoice.ts";

/**
 * Who a grant dialog has chosen, nobody yet.
 * @returns The choice, its setters, and how to clear it.
 */
export function useGranteeChoice(): IGranteeChoice {
  const [subject, setSubject] = useState<ISubject | undefined>(undefined);
  const [shouldIncludeSubteams, setShouldIncludeSubteams] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const clear = () => {
    setSubject(undefined);
    setShouldIncludeSubteams(false);
    setIsSubmitted(false);
  };
  return {
    subject,
    setSubject,
    shouldIncludeSubteams,
    setShouldIncludeSubteams,
    isSubmitted,
    setIsSubmitted,
    clear,
  };
}

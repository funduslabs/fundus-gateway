import { useState } from "react";
import type { ISubject } from "../../../interfaces/ISubject.ts";
import type { IGranteeChoice } from "../interfaces/IGranteeChoice.ts";

/**
 * Who a grant dialog has chosen, nobody yet.
 * @returns The choice, its setters, and how to clear it.
 */
export function useGranteeChoice(): IGranteeChoice {
  const [subject, setSubject] = useState<ISubject | undefined>(undefined);
  const [includeSubteams, setIncludeSubteams] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const clear = () => {
    setSubject(undefined);
    setIncludeSubteams(false);
    setSubmitted(false);
  };
  return { subject, setSubject, includeSubteams, setIncludeSubteams, submitted, setSubmitted, clear };
}

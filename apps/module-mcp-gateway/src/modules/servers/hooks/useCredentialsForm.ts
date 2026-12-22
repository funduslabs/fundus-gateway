import type { IVersionedServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import type { ICredentialsForm } from "../interfaces/ICredentialsForm.ts";

/**
 * The values of the credentials form, filled from the credentials as read.
 * @param current The credentials as read.
 * @returns The values and their setters.
 */
export function useCredentialsForm(current: IVersionedServerCredentials): ICredentialsForm {
  const [reference, setReference] = useState(current.reference);
  const [injection, setInjection] = useState<ICredentialsForm["injection"]>(
    current.injection ?? "authorization_bearer",
  );
  const [headerName, setHeaderName] = useState(current.headerName ?? "");
  const [isSubmitted, setIsSubmitted] = useState(false);
  return {
    reference,
    setReference,
    injection,
    setInjection,
    headerName,
    setHeaderName,
    isSubmitted,
    setIsSubmitted,
  };
}

import { useState } from "react";
import type { IOAuthClientForm } from "../interfaces/IOAuthClientForm.ts";
import type { IOAuthClientValues } from "../interfaces/IOAuthClientValues.ts";
import type { IServerOAuth } from "../interfaces/IServerOAuth.ts";

/**
 * The values of the form of a pre-registered OAuth client, filled from the configuration as read.
 * @param oauth The OAuth configuration as read.
 * @returns The values and how they change.
 */
export function useOAuthClientForm(oauth: IServerOAuth): IOAuthClientForm {
  const [values, setValues] = useState<IOAuthClientValues>({
    clientId: oauth.clientId ?? "",
    method: oauth.tokenEndpointAuthMethod ?? "client_secret_basic",
    clientSecretReference: oauth.clientSecretReference,
    issuer: oauth.issuer ?? "",
    scopes: oauth.scopes?.join(" ") ?? "",
  });
  const [isSubmitted, setIsSubmitted] = useState(false);
  return {
    values,
    change: (changed) => setValues((before) => ({ ...before, ...changed })),
    isSubmitted,
    setIsSubmitted,
  };
}

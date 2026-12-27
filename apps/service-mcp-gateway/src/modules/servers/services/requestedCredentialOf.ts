import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { type IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { credentialsNotConfigurable } from "../errors/credentialsNotConfigurable.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { serverCredentialsUpdateDocumentSchema } from "../schemas/serverCredentialsUpdateDocumentSchema.ts";
import { sharedCredentialModes } from "../../../constants/sharedCredentialModes.ts";

/**
 * The configuration a request asks for, `null` to remove it. `409`
 * `credentials_not_configurable` when the server's mode has no shared
 * credential.
 *
 * @param input - The server's row as it is and the attributes of the update document.
 * @returns The requested configuration or `null`, or `409`.
 */
export function requestedCredentialOf(input: {
  readonly current: IServerRow;
  readonly attributes: z.output<typeof serverCredentialsUpdateDocumentSchema>["data"]["attributes"];
}): IResult<IServerCredential | null, IRequestError> {
  const { current, attributes } = input;
  if (!sharedCredentialModes.includes(current.credentialMode)) {
    return err(credentialsNotConfigurable(current.credentialMode, "reference"));
  }
  if (attributes.reference === null || attributes.reference === undefined) return ok(null);
  return ok({
    reference: attributes.reference,
    // The document schema requires the injection with a reference, and the header name exactly with `header`.
    injection: attributes.injection ?? "authorization_bearer",
    headerName: attributes.injection === "header" ? (attributes.headerName ?? null) : null,
  });
}

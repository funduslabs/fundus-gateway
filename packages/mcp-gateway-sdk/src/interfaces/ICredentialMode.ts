import type { components } from "../generated/v1.ts";

/** A credential mode a server can be registered with (`credential-modes`): its id. */
export interface ICredentialMode {
  /** The mode, as `credentialMode` of a server names it. */
  readonly id: components["schemas"]["CredentialModes"]["id"];
}

import type { IVaultEndpoint } from "@fundusstack/testing";

/** The Vault of the test run, set up for the gateway's provider (`startTestVault`). */
export interface TestVault extends IVaultEndpoint {
  /** The AppRole the gateway logs in with. */
  readonly roleId: string;
  /** Its secret id. */
  readonly secretId: string;
}

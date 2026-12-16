import type { VaultEndpoint } from "@fundusstack/testing";

/** The Vault of the test run, set up for the gateway's provider (`startTestVault`). */
export interface TestVault extends VaultEndpoint {
  /** The AppRole the gateway logs in with. */
  readonly roleId: string;
  /** Its secret id. */
  readonly secretId: string;
}

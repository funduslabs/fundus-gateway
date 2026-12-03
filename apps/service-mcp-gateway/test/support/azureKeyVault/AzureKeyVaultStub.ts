/**
 * A local HTTP stub of Microsoft Entra ID's token endpoint and the Key
 * Vault secrets API of one vault (`startAzureKeyVaultStub`); there is no
 * official Key Vault emulator.
 */
export interface AzureKeyVaultStub {
  /** Base URL, both the authority host and the vault's URL. */
  readonly url: string;
  /** The client secret the token endpoint accepts. */
  readonly clientSecret: string;
  /** Sets a secret's current value. */
  setSecret(name: string, value: string): void;
  /** Deletes a secret: reading it answers `404`. */
  deleteSecret(name: string): void;
  /** Takes the identity's access to a secret away: reading it answers `403`. */
  forbidSecret(name: string): void;
  /** Stops the stub. */
  close(): Promise<void>;
}

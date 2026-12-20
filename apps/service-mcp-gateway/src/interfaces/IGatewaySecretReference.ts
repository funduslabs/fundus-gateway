import type { ISecretReference } from "@fundusstack/secrets";
import type { AzureKeyVaultSecretReference } from "@fundusstack/secrets-azure-key-vault";

/**
 * A secret reference the gateway resolves: `vault://<mount>/<path>[?version=<n>]#<field>`
 * or `azkv://<vault>/<secret>[/<version>]`. `@fundusstack/secrets` 0.11 knows only
 * `vault://`; this union is temporary until FUN-220 moves the gateway to the secret provider contract.
 */
export type IGatewaySecretReference = ISecretReference | AzureKeyVaultSecretReference;

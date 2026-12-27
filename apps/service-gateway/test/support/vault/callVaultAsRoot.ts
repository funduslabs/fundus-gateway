import type { IVaultEndpoint } from "@fundusstack/testing-sdk/environment";

/**
 * Calls Vault's HTTP API with the root token, to set it up or look into
 * it; returns the JSON body (`{}` when empty), or `undefined` for `404`.
 */
export async function callVaultAsRoot(
  vault: IVaultEndpoint,
  method: string,
  path: string,
  body?: unknown,
): Promise<Record<string, any> | undefined> {
  const response = await fetch(`${vault.url}/v1/${path}`, {
    method,
    headers: { "X-Vault-Token": vault.rootToken, "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`Vault ${method} ${path}: ${response.status} ${text}`);
  return text === "" ? {} : (JSON.parse(text) as Record<string, any>);
}

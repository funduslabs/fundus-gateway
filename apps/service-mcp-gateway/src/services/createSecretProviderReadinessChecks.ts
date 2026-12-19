import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { ReadinessCheck, RequestError } from "@fundusstack/server";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Sends one `GET` within `timeoutMs`, without following a redirect, and
 * returns the status; `unavailable` naming only the service when nothing
 * answers.
 */
async function statusOf(
  url: string,
  timeoutMs: number,
  headers: Record<string, string>,
  service: string,
): Promise<IResult<number, RequestError>> {
  const answered = await attempt(async () => {
    const response = await fetch(url, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    return response.status;
  });
  return answered.isOk
    ? answered
    : err({ code: "unavailable", detail: `${service} did not answer within ${timeoutMs} ms.` });
}

/**
 * Readiness of the configured secret providers: Vault
 * answers its health endpoint as initialised and unsealed (a standby
 * counts), and every configured Azure Key Vault answers at all (`401`
 * without a token is the expected answer; a `5xx` fails). No credential
 * is sent and no secret read, so the check costs the providers nothing
 * and never needs a login. Without a configured provider there is no
 * check. The transit server of `keyManagement` is checked like Vault.
 *
 * @param context - The configuration with the secret providers, the key management and the readiness timeout.
 * @returns One check per configured Vault, transit server and set of Azure Key Vaults; none without a provider.
 */
export function createSecretProviderReadinessChecks(
  context: Pick<IApplicationContext, "config">,
): ReadinessCheck[] {
  const { vault, azureKeyVault } = context.config.secrets;
  const { keyManagement } = context.config;
  const timeoutMs = context.config.durations.readinessTimeout;
  const checks: ReadinessCheck[] = [];
  /** Vault, or OpenBao, answers its health endpoint as initialised and unsealed. */
  const vaultHealthCheck = (name: string, address: string, service: string): ReadinessCheck =>
    readinessCheckOf(name, async () => {
      const status = await statusOf(
        `${address.replace(/\/+$/u, "")}/v1/sys/health?standbyok=true&perfstandbyok=true`,
        timeoutMs,
        // `sys/health` belongs to the root namespace, so no namespace is sent; a Vault Agent or
        // Proxy with `require_request_header` wants `X-Vault-Request`, as the provider sends it.
        { "X-Vault-Request": "true" },
        service,
      );
      if (!status.isOk) return status;
      if (status.value !== 200) {
        return err({
          code: "unavailable",
          detail: `${service} answered ${status.value}: sealed, uninitialised or failing.`,
        });
      }
      return ok(undefined);
    });
  if (vault !== undefined) checks.push(vaultHealthCheck("vault:connection", vault.address, "Vault"));
  if (keyManagement?.type === "transit") {
    checks.push(vaultHealthCheck("key-management:connection", keyManagement.address, "The transit server"));
  }
  if (azureKeyVault !== undefined) {
    checks.push(
      readinessCheckOf("azure-key-vault:connection", async () => {
        const failing: string[] = [];
        await Promise.all(
          Object.entries(azureKeyVault.vaults).map(async ([name, { url }]) => {
            const status = await statusOf(`${url.replace(/\/+$/u, "")}/`, timeoutMs, {}, name);
            if (!status.isOk || status.value >= 500) failing.push(name);
          }),
        );
        if (failing.length === 0) return ok(undefined);
        return err({
          code: "unavailable",
          detail: `Azure Key Vault ${failing.toSorted().join(", ")} did not answer.`,
        });
      }),
    );
  }
  return checks;
}

import { FundusError } from "@funduslabs/core";
import type { ReadinessCheck } from "@funduslabs/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";

/**
 * Sends one `GET` within `timeoutMs`, without following a redirect, and
 * returns the status; `unavailable` naming only the service when nothing
 * answers.
 */
async function statusOf(url: string, timeoutMs: number, headers: Record<string, string>, service: string) {
  try {
    const response = await fetch(url, {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    return response.status;
  } catch {
    throw new FundusError("unavailable", `${service} did not answer within ${timeoutMs} ms.`);
  }
}

/**
 * Readiness of the configured secret providers (ADR 0029 §5): Vault
 * answers its health endpoint as initialised and unsealed (a standby
 * counts), and every configured Azure Key Vault answers at all (`401`
 * without a token is the expected answer; a `5xx` fails). No credential
 * is sent and no secret read, so the check costs the providers nothing
 * and never needs a login. Without a configured provider there is no
 * check.
 */
export function createSecretProviderReadinessChecks(
  context: Pick<ApplicationContext, "config">,
): ReadinessCheck[] {
  const { vault, azureKeyVault } = context.config.secrets;
  const timeoutMs = context.config.durations.readinessTimeout;
  const checks: ReadinessCheck[] = [];
  if (vault !== undefined) {
    checks.push({
      name: "vault:connection",
      check: async () => {
        const status = await statusOf(
          `${vault.address.replace(/\/+$/u, "")}/v1/sys/health?standbyok=true&perfstandbyok=true`,
          timeoutMs,
          // `sys/health` belongs to the root namespace, so no namespace is sent; a Vault Agent or
          // Proxy with `require_request_header` wants `X-Vault-Request`, as the provider sends it.
          { "X-Vault-Request": "true" },
          "Vault",
        );
        if (status !== 200) {
          throw new FundusError("unavailable", `Vault answered ${status}: sealed, uninitialised or failing.`);
        }
      },
    });
  }
  if (azureKeyVault !== undefined) {
    checks.push({
      name: "azure-key-vault:connection",
      check: async () => {
        const failing: string[] = [];
        await Promise.all(
          Object.entries(azureKeyVault.vaults).map(async ([name, { url }]) => {
            const status = await statusOf(`${url.replace(/\/+$/u, "")}/`, timeoutMs, {}, name).catch(
              () => undefined,
            );
            if (status === undefined || status >= 500) failing.push(name);
          }),
        );
        if (failing.length > 0) {
          throw new FundusError(
            "unavailable",
            `Azure Key Vault ${failing.toSorted().join(", ")} did not answer.`,
          );
        }
      },
    });
  }
  return checks;
}

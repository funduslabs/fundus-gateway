import { attempt, err, type IResult, ok } from "@fundusstack/core";
import type { IReadinessCheck, IRequestError } from "@fundusstack/server";
import { readinessCheckOf } from "./readinessCheckOf.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";

/**
 * Sends one `GET` within `timeoutMs`, without following a redirect, and
 * returns the status; `unavailable` naming only the service when nothing
 * answers.
 *
 * @param url - The URL to ask.
 * @param input - The timeout in milliseconds, the headers to send and the service's name.
 * @returns The status, or `unavailable`.
 */
async function statusOf(
  url: string,
  input: { readonly timeoutMs: number; readonly headers: Record<string, string>; readonly service: string },
): Promise<IResult<number, IRequestError>> {
  const { timeoutMs } = input;
  const answered = await attempt(async () => {
    const response = await fetch(url, {
      headers: input.headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    await response.body?.cancel();
    return response.status;
  });
  return answered.isOk
    ? answered
    : err({ code: "unavailable", detail: `${input.service} did not answer within ${timeoutMs} ms.` });
}

/**
 * Vault, or OpenBao, answers its health endpoint as initialised and unsealed.
 *
 * @param name - The check's name.
 * @param input - The server's address, its name in a failure and the timeout in milliseconds.
 * @returns The readiness check.
 */
function vaultHealthCheck(
  name: string,
  input: { readonly address: string; readonly service: string; readonly timeoutMs: number },
): IReadinessCheck {
  const { service } = input;
  return readinessCheckOf(name, async () => {
    const status = await statusOf(
      `${input.address.replace(/\/+$/u, "")}/v1/sys/health?standbyok=true&perfstandbyok=true`,
      // `sys/health` belongs to the root namespace, so no namespace is sent; a Vault Agent or
      // Proxy with `require_request_header` wants `X-Vault-Request`, as the provider sends it.
      { timeoutMs: input.timeoutMs, headers: { "X-Vault-Request": "true" }, service },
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
}

/**
 * Every configured Azure Key Vault answers at all; a `5xx` fails.
 *
 * @param vaults - The configured vaults, by name.
 * @param timeoutMs - The timeout of each request in milliseconds.
 * @returns The readiness check.
 */
function azureKeyVaultCheck(
  vaults: Readonly<Record<string, { readonly url: string }>>,
  timeoutMs: number,
): IReadinessCheck {
  return readinessCheckOf("azure-key-vault:connection", async () => {
    const failing: string[] = [];
    await Promise.all(
      Object.entries(vaults).map(async ([name, { url }]) => {
        const status = await statusOf(`${url.replace(/\/+$/u, "")}/`, {
          timeoutMs,
          headers: {},
          service: name,
        });
        if (!status.isOk || status.value >= 500) failing.push(name);
      }),
    );
    if (failing.length === 0) return ok(undefined);
    return err({
      code: "unavailable",
      detail: `Azure Key Vault ${failing.toSorted().join(", ")} did not answer.`,
    });
  });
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
): IReadinessCheck[] {
  const { vault, azureKeyVault } = context.config.secrets;
  const { keyManagement } = context.config;
  const timeoutMs = context.config.durations.readinessTimeout;
  const checks: IReadinessCheck[] = [];
  if (vault !== undefined) {
    checks.push(
      vaultHealthCheck("vault:connection", { address: vault.address, service: "Vault", timeoutMs }),
    );
  }
  if (keyManagement?.type === "transit") {
    checks.push(
      vaultHealthCheck("key-management:connection", {
        address: keyManagement.address,
        service: "The transit server",
        timeoutMs,
      }),
    );
  }
  if (azureKeyVault !== undefined) checks.push(azureKeyVaultCheck(azureKeyVault.vaults, timeoutMs));
  return checks;
}

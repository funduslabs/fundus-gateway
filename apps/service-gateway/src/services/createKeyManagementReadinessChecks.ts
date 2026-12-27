import { attempt, err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IReadinessCheck, IRequestError } from "@fundusstack/server-sdk/http";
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
 * OpenBao or HashiCorp Vault answers its health endpoint as initialised and unsealed.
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
 * Readiness of the transit server of `keyManagement`: OpenBao or HashiCorp
 * Vault answers its health endpoint as initialised and unsealed (a standby
 * counts). No credential is sent and no key used, so the check costs the
 * server nothing and never needs a login. A key file has no check.
 *
 * @param context - The configuration with the key management and the readiness timeout.
 * @returns The check of the transit server; none for a key file.
 */
export function createKeyManagementReadinessChecks(
  context: Pick<IApplicationContext, "config">,
): IReadinessCheck[] {
  const { keyManagement } = context.config;
  if (keyManagement?.type !== "transit") return [];
  return [
    vaultHealthCheck("key-management:connection", {
      address: keyManagement.address,
      service: "The transit server",
      timeoutMs: context.config.durations.readinessTimeout,
    }),
  ];
}

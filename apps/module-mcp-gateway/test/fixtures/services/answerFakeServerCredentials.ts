import type { IServer, IServerCredentials } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeAttributesOf } from "./fakeAttributesOf.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeCredentialsOf } from "./fakeCredentialsOf.ts";
import { fakeDiscover } from "./fakeDiscover.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeResource } from "./fakeResource.ts";

/** The changed credentials a write document asks for, or the error answer when they cannot be configured. */
function changedCredentialsOf(
  current: IServerCredentials,
  attributes: Record<string, unknown>,
): IServerCredentials | Response {
  // A stored secret is only written: the fake keeps whether one is stored, never its value.
  const stored = current.mode === "stored_secret";
  if (stored !== "secret" in attributes) return fakeFailure(409, "credentials_not_configurable");
  if (!stored && current.mode !== "secret_reference" && current.mode !== "dynamic_secret")
    return fakeFailure(409, "credentials_not_configurable");
  const reference = stored ? null : (attributes["reference"] as string | null);
  if (reference !== null && !/^(vault|azkv):\/\//u.test(reference))
    return fakeFailure(400, "invalid_request", "/data/attributes/reference");
  const configured = stored ? attributes["secret"] !== null : reference !== null;
  return {
    ...current,
    reference,
    isSecretStored: stored && configured,
    injection: configured ? (attributes["injection"] as IServerCredentials["injection"]) : null,
    headerName: configured ? ((attributes["headerName"] as string | undefined) ?? null) : null,
    updatedAt: now(),
  };
}

/**
 * The answers of `/v1/servers/{id}/credentials`: read, and written with
 * `If-Match`; configuring the credential of a server waiting for it starts
 * its discovery.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param server The server.
 * @returns The answer.
 */
export async function answerFakeServerCredentials(
  state: IFakeGatewayState,
  request: Request,
  server: IServer,
): Promise<Response> {
  const id = server.id;
  const current = fakeCredentialsOf(state, server);
  const credentialsKey = `credentials:${id}`;
  const answerCredentials = (item: IServerCredentials) =>
    fakeDocument({ data: fakeResource("server-credentials", item) }, 200, {
      etag: fakeEtagOf(state, credentialsKey),
    });
  if (request.method === "GET") return answerCredentials(current);
  if (request.headers.get("if-match") !== fakeEtagOf(state, credentialsKey))
    return fakeFailure(412, "precondition_failed");
  const changed = changedCredentialsOf(current, await fakeAttributesOf(request));
  if (changed instanceof Response) return changed;
  state.credentials.set(id, changed);
  fakeBump(state, credentialsKey);
  // Configured: a reference is set, or a secret is stored.
  const configured = changed.reference !== null || changed.isSecretStored;
  if (configured && server.status === "discovery_pending") {
    const discovered: IServer = {
      ...server,
      status: "pending_approval",
      discoveryNextStep: null,
      discoveredAt: now(),
    };
    state.servers.set(id, discovered);
    fakeBump(state, id);
    fakeDiscover(state, discovered);
  }
  return answerCredentials(changed);
}

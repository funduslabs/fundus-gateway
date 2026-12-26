import type { FakeGateway } from "../interfaces/FakeGateway.ts";
import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import type { IFakeGatewayOptions } from "../interfaces/IFakeGatewayOptions.ts";
import { gatewayFixtures } from "../constants/gatewayFixtures.ts";
import { answerFakeGateway } from "./answerFakeGateway.ts";
import { createFakeGatewayState } from "./createFakeGatewayState.ts";
import { fakeChangeDefinition } from "./fakeChangeDefinition.ts";
import { fakeRecordCall } from "./fakeRecordCall.ts";
import { fakeSecrets } from "./fakeSecrets.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { gatewayFetch } from "./gatewayFetch.ts";
import { isPageSizeRefused } from "./isPageSizeRefused.ts";

/**
 * A `fetch` handler of the test platform that answers like a gateway with
 * `fixtures`: `/v1/me`, the servers with their tools and credentials, the
 * catalog templates, the approval requests, the virtual servers, the
 * session's catalog with its client setups (searched, filtered by
 * usability, a personal connection `connected` while the session has an
 * active one) and the session's connections (listed and revoked; starting
 * a connection completes it at once, as if the person signed in), which
 * it changes in memory with the rules of the service (unique prefix and
 * slug, a registration opens an approval request, approving a server
 * approves its tools, only tools of approved servers, unique exposed
 * names, blocking only approved servers, `If-Match`, `Idempotency-Key`
 * replays), the grants and the permission check (direct and team grants,
 * observe mode, kill switches), the kill switches, the would-be denials,
 * the settings with their changes (a second person for registrations),
 * the recommended permissions, the audit log with its export, the
 * re-identifications with four eyes (the caller is the test user, or whom
 * `actAs` names) the platform's directory and its secrets. Registered
 * servers list the tool `search`. A page larger than the OpenAPI document
 * allows is `400`, as from the service. Anything else is answered by
 * `gatewayFetch`.
 * @param fixtures What the gateway holds at the start; `gatewayFixtures` by default.
 * @param options Whether a registration is approved at once, and the catalog's page size.
 * @returns The `fetch` handler with what a test changes behind the console's back.
 */
export function fakeGateway(
  fixtures: GatewayFixtures = gatewayFixtures,
  options: IFakeGatewayOptions = {},
): FakeGateway {
  const state = createFakeGatewayState(fixtures, options);
  const secrets = fakeSecrets();
  const fallback = gatewayFetch();
  const answer = async (request: Request): Promise<Response> =>
    isPageSizeRefused(request)
      ? fakeFailure(400, "validation_failed")
      : ((await answerFakeGateway(state, request)) ?? (await secrets(request)) ?? fallback(request));
  return Object.assign(answer, {
    changeDefinition: (prefix: string, name: string, description: string) =>
      fakeChangeDefinition(state, prefix, name, description),
    receiveClientCall: () => fakeRecordCall(state, "Client 7"),
    actAs: (principalId: string) => {
      state.caller = principalId;
    },
    exports: state.exports,
  });
}

import type { GatewayFixtures } from "../interfaces/GatewayFixtures.ts";
import type { IFakeGatewayOptions } from "../interfaces/IFakeGatewayOptions.ts";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { testPrincipalId } from "../constants/testPrincipalId.ts";
import { noCredentials } from "../constants/noCredentials.ts";
import { definitionOf } from "./definitionOf.ts";

/** The items by id. */
function byId<TItem extends { readonly id: string }>(items: readonly TItem[]): Map<string, TItem> {
  return new Map(items.map((item) => [item.id, item]));
}

/** The definition each approved tool's pin is the hash of, by tool id. */
function pinnedOf(fixtures: GatewayFixtures): IFakeGatewayState["pinned"] {
  return new Map(
    fixtures.tools.flatMap((tool) =>
      tool.approvedDefinitionHash === null
        ? []
        : [
            [
              tool.id,
              { definition: definitionOf(tool), definitionHash: tool.approvedDefinitionHash },
            ] as const,
          ],
    ),
  );
}

/**
 * The state of a fake gateway that starts with `fixtures`, answering as the test user unless `options.caller` names another.
 * @param fixtures What the gateway holds at the start.
 * @param options The options of `fakeGateway`.
 * @returns The state.
 */
export function createFakeGatewayState(
  fixtures: GatewayFixtures,
  options: IFakeGatewayOptions,
): IFakeGatewayState {
  return {
    fixtures,
    options,
    servers: byId(fixtures.servers),
    tools: byId(fixtures.tools),
    virtualServers: byId(fixtures.virtualServers),
    approvals: byId(fixtures.approvals),
    grants: byId(fixtures.permissions),
    killSwitches: byId(fixtures.killSwitches),
    connections: byId(fixtures.connections),
    auditRecords: fixtures.auditRecords,
    reidentifications: byId(fixtures.reidentifications),
    exports: [],
    caller: options.caller ?? testPrincipalId,
    credentials: byId((options.credentials ?? []).map((item) => ({ ...noCredentials, ...item }))),
    pinned: pinnedOf(fixtures),
    isSecondApproverRequired: fixtures.settings.isSecondApproverRequired,
    settingChanges: [...fixtures.settingChanges],
    tour: options.tour ?? { status: "not_started", focus: null, step: null, call: "none" },
    versions: new Map(),
    created: 100,
    replays: new Map(),
  };
}

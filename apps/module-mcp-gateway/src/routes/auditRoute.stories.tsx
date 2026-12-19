import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { Meta } from "@storybook/react-vite";
import { gatewayFixtures } from "../../test/fixtures/constants/gatewayFixtures.ts";
import { pseudonyms } from "../../test/fixtures/constants/pseudonyms.ts";
import { analyst, at, routeMeta } from "../../test/fixtures/routeStories.tsx";
import { fixtureId } from "../../test/fixtures/services/fixtureId.ts";
import { manyAuditRecords } from "../../test/fixtures/services/manyAuditRecords.ts";

/** `auditRoute.tsx`, as the host mounts it below `/mcp-gateway`. */
const meta = { ...routeMeta, title: "Routes/Audit" } satisfies Meta;

export default meta;

/** An hour in milliseconds. */
const HOUR = 60 * 60 * 1000;

/** The audit log. */
export const Audit = at({ path: "/audit", permissions: analyst });

/** The overview's link to the blocked calls. */
export const DeniedCalls = at({ path: "/audit?decision=denied", permissions: analyst });

/** A server's link to the calls it would have denied in the last 7 days. */
export const WouldBeDenials = at({
  path: `/audit?decision=observed&server=${fixtureId("srv", 2)}&from=${new Date(Date.now() - 7 * 24 * HOUR).toISOString()}&to=${new Date().toISOString()}`,
  permissions: analyst,
});

/** More calls than a page holds. */
export const LongRange = at(
  { path: "/audit", permissions: analyst },
  {
    ...gatewayFixtures,
    auditRecords: manyAuditRecords(),
  },
);

/** Why a call was blocked, for someone who only reads the log. */
export const Auditor = at({
  path: `/audit?record=${fixtureId("aud", 1)}`,
  permissions: [PERMISSIONS.readAudit],
});

/** The same, as the gateway answers them: no servers, tools or virtual servers they could name. */
export const AuditorWithoutServers = at(
  { path: `/audit?record=${fixtureId("aud", 1)}`, permissions: [PERMISSIONS.readAudit] },
  { ...gatewayFixtures, servers: [], tools: [], virtualServers: [] },
);

/** A blocked call whose caller has a request waiting for a decision. */
export const BlockedCall = at({ path: `/audit?record=${fixtureId("aud", 1)}`, permissions: analyst });

/** A call of the second person, through Client 2. */
export const ClientCall = at({ path: `/audit?record=${fixtureId("aud", 2)}`, permissions: analyst });

/** A stopped call of the third person, whom nobody asked about yet. */
export const StoppedCall = at({ path: `/audit?record=${fixtureId("aud", 4)}`, permissions: analyst });

/** The calls of one pseudonym. */
export const Pseudonym = at({ path: `/audit?principal=${pseudonyms[1]}`, permissions: analyst });

/** A custom range of one day. */
export const CustomRange = at({
  path: "/audit?range=custom&from=2026-12-01T00:00:00Z&to=2026-12-02T00:00:00Z",
  permissions: analyst,
});

/** A custom range that ends before it starts. */
export const ReversedRange = at({
  path: "/audit?range=custom&from=2026-12-02T00:00:00Z&to=2026-12-01T00:00:00Z",
  permissions: analyst,
});

/** A custom range without a start. */
export const RangeWithoutStart = at({ path: "/audit?range=custom", permissions: analyst });

/** A custom range whose end is malformed. */
export const MalformedEnd = at({
  path: "/audit?range=custom&from=2026-12-01T00:00:00Z&to=2026-12-01T10:0x:00Z",
  permissions: analyst,
});

/** Search parameters the console does not know or cannot read. */
export const MalformedSearch = at({
  path: `/audit?range=constructor&decision=maybe&from=yesterday&server=${fixtureId("srv", 1)}&tool=jira__search&principal=${pseudonyms[0]}&record=aud_1&other=x`,
  permissions: analyst,
});

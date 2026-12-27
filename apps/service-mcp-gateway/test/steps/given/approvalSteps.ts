import { Given } from "@cucumber/cucumber";
import { interpolate } from "@fundusstack/testing-sdk/steps";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Given(
  "the approval {string} was opened before definitions were checked",
  async function (this: GatewayWorld, approval: string) {
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        update mcp_gateway.approvals_request
        set findings = null, warnings = '[]', policy = jsonb_set(policy, '{decisionReason}', '"rejection"')
        where id = ${interpolate(approval, this.values)}`,
    );
  },
);

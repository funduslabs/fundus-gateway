import { ok, strictEqual } from "node:assert/strict";
import { Then } from "@cucumber/cucumber";
import { postgresUrl, useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";

Then(
  "the definition checker's transaction sees the check schedule of every tenant and no other tenant row",
  async function (this: GatewayWorld) {
    const { postgres } = this.environment;
    const counts = await useDatabase(postgresUrl({ endpoint: postgres, role: postgres.application }), (sql) =>
      sql.begin(async (transaction) => {
        await transaction`select set_config('app.definition_checker', 'on', true)`;
        const [row] = await transaction<{ schedules: number; tenants: number; others: number }[]>`
          select
            (select count(*)::int from mcp_gateway.servers_definition_check) as schedules,
            (select count(distinct tenant_id)::int from mcp_gateway.servers_definition_check) as tenants,
            (select count(*)::int from mcp_gateway.servers_server)
              + (select count(*)::int from mcp_gateway.servers_tool)
              + (select count(*)::int from mcp_gateway.approvals_request)
              + (select count(*)::int from mcp_gateway.outbox_message) as others`;
        return row;
      }),
    );
    ok((counts?.tenants ?? 0) >= 2, `The checker saw the schedules of ${counts?.tenants} tenants.`);
    strictEqual(counts?.others, 0, `The checker saw ${counts?.others} rows of other tables.`);
  },
);

import { Given } from "@cucumber/cucumber";
import { useDatabase } from "@fundusstack/testing-sdk/environment";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { requireOrganization } from "../../support/requireOrganization.ts";

Given(
  "another delivery is deleting the data of {string}",
  async function (this: GatewayWorld, organization: string) {
    // The purge record a delivery writes before its first deletion, under a lease that has not run out.
    const { tenantId } = requireOrganization(this, organization);
    await useDatabase(
      this.databaseUrl,
      (sql) => sql`
        insert into mcp_gateway.tenant_purge (tenant_id, id, data_retained_until, lease_token, leased_until)
        values (${tenantId}, ${tenantId}, now(), 'another-delivery', now() + interval '2 minutes')`,
    );
  },
);

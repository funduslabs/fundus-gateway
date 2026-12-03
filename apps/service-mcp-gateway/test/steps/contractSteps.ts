/**
 * @file The contract test suite of `@funduslabs/testing` (ADR G-0011 §12,
 * ADR G-0013 §3.8): the steps of the contract features the gateway runs
 * (see `cucumber.json`) with what they need to know about it. The
 * two-tenant probes are the gateway's own features.
 */
import { createId, type FundusEvent } from "@funduslabs/core";
import { defineContractSteps, postgresUrl, useDatabase } from "@funduslabs/testing";
import { join } from "node:path";
import { appDirectory } from "../support/appDirectory.ts";
import { coverageDirectory } from "../support/coverageDirectory.ts";
import type { GatewayWorld } from "../support/GatewayWorld.ts";
import { recordApiCall } from "../coverage/recordApiCall.ts";
import { platformEventsPath } from "../support/http/postPlatformDelivery.ts";
import { platformEventOf } from "../support/platformEventOf.ts";
import { testWebhookSecret } from "../support/testWebhookSecret.ts";

/** The value under which the contract tests remember their licensed organisation. */
const CONTRACT_TENANT = "contractTenant";

defineContractSteps({
  coverageDirectory,
  recordApiCall,
  service: (world) => {
    const { port } = (world as GatewayWorld).environment.service;
    return { port, host: `127.0.0.1:${port}` };
  },
  database: (world) => {
    const { postgres } = (world as GatewayWorld).environment;
    return {
      url: postgres.url,
      applicationUrl: postgresUrl({ endpoint: postgres, role: postgres.application }),
      schema: "mcp_gateway",
      // Drizzle's records of the applied migrations belong to no tenant. The key versions of
      // @funduslabs/pseudonymization are one row per tenant, keyed on tenant_id alone (its upsert
      // needs that key), with forced row-level security from the package; the contract asks for
      // composite keys, so it is listed here until the contract accepts a key that is tenant_id.
      globalTables: ["__drizzle_migrations", "audit_pseudonym_key"],
    };
  },
  outbox: (world) => ({
    url: (world as GatewayWorld).environment.postgres.url,
    table: "mcp_gateway.outbox_message",
  }),
  modules: { directory: join(appDirectory, "src", "modules") },
  // An organisation with the gateway's license, whose user.deleted the webhook feature delivers.
  prepare: async (world) => {
    const { tenantId } = await (world as GatewayWorld).fakePlatform.addOrganization("active");
    (world as GatewayWorld).values.set(CONTRACT_TENANT, tenantId);
  },
  webhookEndpoint: (world) => {
    const gateway = world as GatewayWorld;
    return {
      path: platformEventsPath,
      secret: testWebhookSecret,
      event: () =>
        platformEventOf({
          type: "user.deleted",
          tenantId: gateway.values.get(CONTRACT_TENANT) ?? "",
          data: { userId: createId("usr") },
        }) as unknown as FundusEvent,
      processedCount: async (webhookId) => {
        const [row] = await useDatabase(
          gateway.environment.postgres.url,
          (sql) => sql<{ count: number }[]>`
            select count(*)::int as count from mcp_gateway.lifecycle_delivery where webhook_id = ${webhookId}`,
        );
        return row?.count ?? 0;
      },
    };
  },
});

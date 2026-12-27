/**
 * @file The contract test suite of `@fundusstack/testing-sdk`: the steps of the contract features the gateway runs
 * (see `cucumber.json`) with what they need to know about it. The
 * two-tenant probes are the gateway's own features.
 */
import { createUuidV7, type IEventEnvelope } from "@fundusstack/platform-sdk/core";
import {
  defineContractSteps,
  defineDatabaseContractSteps,
  type IContractSteps,
} from "@fundusstack/testing-sdk/contract";
import { postgresUrl, useDatabase } from "@fundusstack/testing-sdk/environment";
import { coverageDirectory } from "../support/coverageDirectory.ts";
import { insertTenantRows } from "../support/insertTenantRows.ts";
import type { GatewayWorld } from "../support/GatewayWorld.ts";
import { recordApiCall } from "../support/http/recordApiCall.ts";
import { platformEventsPath } from "../support/http/postPlatformDelivery.ts";
import { platformEventOf } from "../support/platformEventOf.ts";
import { testWebhookSecret } from "../support/testWebhookSecret.ts";

/** The value under which the contract tests remember their organisation. */
const CONTRACT_TENANT = "contractTenant";

/** The gateway as the contract features see it. */
const contract: IContractSteps = {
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
      // @fundusstack/server-sdk/pseudonymization are one row per tenant, keyed on tenant_id alone (its upsert
      // needs that key), with forced row-level security from the package; the contract asks for
      // composite keys, so it is listed here until the contract accepts a key that is tenant_id.
      globalTables: ["__drizzle_migrations", "audit_pseudonym_key"],
    };
  },
  // An organisation with the gateway enabled, whose platform.user.deleted the webhook feature delivers.
  prepare: async (world) => {
    const { tenantId } = await (world as GatewayWorld).fakePlatform.addOrganization(true);
    (world as GatewayWorld).values.set(CONTRACT_TENANT, tenantId);
  },
  webhookEndpoint: (world) => {
    const gateway = world as GatewayWorld;
    return {
      path: platformEventsPath,
      secret: testWebhookSecret,
      event: () =>
        platformEventOf({
          type: "platform.user.deleted",
          tenantId: gateway.values.get(CONTRACT_TENANT) ?? "",
          data: { userId: createUuidV7() },
        }) as unknown as IEventEnvelope,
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
  deletion: (world) => {
    const gateway = world as GatewayWorld;
    return {
      platform: gateway.fakePlatform,
      createData: (tenantId) => insertTenantRows(gateway.environment.postgres.url, tenantId),
      // The purge keeps both on purpose: when the tenant lives on, the outbox still delivers what was
      // queued, the purge's own mcp-gateway.tenant_data.purged among it, and the handled deliveries, the
      // purge's own recorded after it, keep a delivery that arrives again from being handled twice.
      keptTables: ["outbox_message", "lifecycle_delivery"],
    };
  },
};

// The gateway runs the database contract features, dataIsolation and deletion, in its one feature run.
defineContractSteps(contract);
defineDatabaseContractSteps(contract);

/**
 * @file The contract test suite of `@funduslabs/testing` (ADR G-0011 §12,
 * ADR G-0013 §3.8): the steps of the contract features the gateway runs
 * (see `cucumber.json`) with what they need to know about it. The
 * two-tenant probes are the gateway's own features.
 */
import { defineContractSteps, postgresUrl } from "@funduslabs/testing";
import { join } from "node:path";
import { appDirectory } from "../support/appDirectory.ts";
import { coverageDirectory } from "../support/coverageDirectory.ts";
import type { GatewayWorld } from "../support/GatewayWorld.ts";
import { recordApiCall } from "../coverage/recordApiCall.ts";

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
      // Drizzle's records of the applied migrations belong to no tenant.
      globalTables: ["__drizzle_migrations"],
    };
  },
  outbox: (world) => ({
    url: (world as GatewayWorld).environment.postgres.url,
    table: "mcp_gateway.outbox_message",
  }),
  modules: { directory: join(appDirectory, "src", "modules") },
});

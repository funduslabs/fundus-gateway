import {
  createServiceDatabase,
  type IPostgresEndpoint,
  type IValkeyEndpoint,
  postgresUrl,
} from "@fundusstack/testing-sdk/environment";
import { type IFakePlatform } from "@fundusstack/testing-sdk/fakes";
import type { StartedNetwork } from "testcontainers";
import type { PlatformStack } from "../interfaces/PlatformStack.ts";
import type { RealPlatformEnvironment } from "../interfaces/RealPlatformEnvironment.ts";
import { startGateway } from "../service/startGateway.ts";
import { writeTestConfig } from "../service/writeTestConfig.ts";
import { createRealPlatform } from "./createRealPlatform.ts";
import { demoBaseHost } from "./demoBaseHost.ts";
import { platformBaseHost } from "./platformBaseHost.ts";

/** Input of `startPlatformGateway`. */
export interface PlatformGatewayInput {
  readonly network: StartedNetwork;
  readonly stack: PlatformStack;
  readonly postgres: IPostgresEndpoint;
  readonly valkey: IValkeyEndpoint;
  /** Only for the settings of `writeTestConfig` that every gateway has; the gateway never calls it. */
  readonly fakePlatform: IFakePlatform;
  readonly runDirectory: string;
}

/**
 * Starts the gateway under test for the `@platform` scenarios: the image
 * with databases of its own (so the gateway of the fake platform, whose
 * tables every scenario empties, never takes its outbox), on the run's
 * network as `mcp-gateway`, the product origin of the real platform. It
 * serves mutual TLS with the internal authority's certificate
 * `mcp-gateway` and calls the platform at its internal address,
 * `https://platform:<port>`, where the tenant comes from the JWT; its
 * `baseUrl` is the base domain, whose subdomains are the tenants, and
 * `demos.baseUrl` the domain of the demos.
 */
export async function startPlatformGateway(input: PlatformGatewayInput): Promise<RealPlatformEnvironment> {
  const [database, journal] = await Promise.all([
    createServiceDatabase({ url: input.postgres.url, database: "mcp_gateway_platform" }),
    createServiceDatabase({ url: input.postgres.url, database: "mcp_gateway_platform_journal" }),
  ]);
  const postgres: IPostgresEndpoint = {
    ...input.postgres,
    database: database.database,
    owner: database.owner,
    application: database.application,
    url: postgresUrl({
      endpoint: input.postgres,
      role: input.postgres.superuser,
      database: database.database,
    }),
  };
  const configFile = writeTestConfig({
    name: "platform-gateway",
    postgres,
    journal,
    valkey: input.valkey,
    fakePlatform: input.fakePlatform,
    platformBaseUrl: `https://${platformBaseHost}:${input.stack.publicPort}`,
    demosBaseUrl: `https://${demoBaseHost}:${input.stack.publicPort}`,
    tls: { files: input.stack.tls.mcpGateway, internalUrl: `https://platform:${input.stack.platformPort}` },
    directory: input.runDirectory,
  });
  const service = await startGateway({
    configFile,
    runDirectory: input.runDirectory,
    name: "platform-gateway",
    isTls: true,
    network: { network: input.network, alias: "mcp-gateway" },
  });
  return { stack: input.stack, client: createRealPlatform(input.stack), service, configFile, postgres };
}

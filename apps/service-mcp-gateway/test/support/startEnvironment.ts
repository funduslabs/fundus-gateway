import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import {
  type IFakePlatform,
  createServiceDatabase,
  saveOpenApiDocument,
  startFakePlatform,
  startFakeSecretProvider,
  startPostgres,
  startValkey,
  startVault,
} from "@fundusstack/testing";
import { mkdtempSync } from "node:fs";
import { Network, type StartedTestContainer } from "testcontainers";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { manifest } from "../../src/constants/manifest.ts";
import { coverageDirectory } from "./coverageDirectory.ts";
import { exposeContainerPort, exposeHostPort, type PortTarget } from "./service/hostPorts.ts";
import { startStubContainer } from "./stubs/startStubContainer.ts";
import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";
import { startGateway } from "./service/startGateway.ts";
import { waitForReadiness } from "./service/waitForReadiness.ts";
import { startPlatformGateway } from "./platform/startPlatformGateway.ts";
import { startPlatformStack } from "./platform/startPlatformStack.ts";
import { writeTestConfig } from "./service/writeTestConfig.ts";
import { testClientSecret } from "./testClientSecret.ts";
import { withTestSecrets } from "./withTestSecrets.ts";
import { otherTenantSecret } from "./testSecrets.ts";

/**
 * Starts everything a test run needs: PostgreSQL with the gateway's
 * database and roles and the erasure journal's, Valkey, HashiCorp Vault for
 * the gateways with their master key in its transit engine, the fake secret
 * provider, which holds `testSecrets` for every organisation the fake
 * platform adds (`withTestSecrets`), the container of the stub MCP and
 * authorization servers, the fake platform with its own SpiceDB and
 * the gateway's manifest, each reachable for the gateway containers
 * (`exposeContainerPort`, `exposeHostPort`), then the gateway image with a generated test
 * `fundus.config.yaml` and its Prometheus endpoint (`startGateway`). It waits until the gateway is
 * ready, points the fake platform's proxy at it and saves its
 * `/_openapi.json`, from which the response steps read the documented schemas.
 * Meanwhile it starts the real platform on a network of the run
 * (`startPlatformStack`) and a second gateway as its product
 * (`startPlatformGateway`), for the scenarios tagged `@platform`.
 */
export async function startEnvironment(): Promise<TestEnvironment> {
  const runDirectory = mkdtempSync(join(tmpdir(), "fundus-service-mcp-gateway-test-"));
  const [postgres, valkey, platform, secretProvider, stubs] = await Promise.all([
    startPostgres({ database: "mcp_gateway" }),
    startValkey(),
    startFakePlatform({ manifest, clientSecret: testClientSecret }).then(withSpiceDbPermissionNames),
    startFakeSecretProvider({
      secrets: { [otherTenantSecret.tenantId]: { [otherTenantSecret.reference]: otherTenantSecret.secret } },
    }),
    startStubContainer(),
  ]);
  const fakePlatform = withTestSecrets(platform, secretProvider);
  const network = await new Network().start();
  const journal = await createServiceDatabase({
    url: postgres.endpoint.url,
    database: "mcp_gateway_journal",
  });
  const vault = await startVault();
  // The data stores straight over the Docker network, the servers of this process through the tunnel.
  await Promise.all([
    exposeContainerPort(postgres.endpoint.port, containerPortOf(postgres.container, 5432)),
    exposeContainerPort(portOf(valkey.endpoint.url), containerPortOf(valkey.container, 6379)),
    exposeContainerPort(portOf(vault.endpoint.url), containerPortOf(vault.container, 8200)),
    exposeHostPort(portOf(fakePlatform.url)),
    exposeHostPort(portOf(secretProvider.address)),
  ]);
  const configFile = writeTestConfig({
    postgres: postgres.endpoint,
    journal,
    valkey: valkey.endpoint,
    fakePlatform,
    secretProvider: secretProvider.address,
    directory: runDirectory,
  });
  // The real platform for the `@platform` scenarios starts while the fake platform's gateway does.
  const [service, realPlatform] = await Promise.all([
    startGateway({ configFile, runDirectory }),
    startPlatformStack({ network, runDirectory }).then((stack) =>
      startPlatformGateway({
        network,
        stack,
        postgres: postgres.endpoint,
        valkey: valkey.endpoint,
        fakePlatform,
        runDirectory,
      }),
    ),
  ]);
  await waitForReadiness(service.port);
  fakePlatform.setProductUrl(`http://127.0.0.1:${service.port}`);
  await saveOpenApiDocument({ port: service.port, coverageDirectory });
  return {
    postgres: postgres.endpoint,
    journal,
    valkey: valkey.endpoint,
    containers: [postgres.container, valkey.container, vault.container],
    fakePlatform,
    vault: vault.endpoint,
    secretProvider,
    stubs,
    service,
    network,
    platform: realPlatform,
    prometheusUrl: `http://127.0.0.1:${service.prometheusPort}/metrics`,
    runDirectory,
  };
}

/**
 * The fake platform, granting `mcp-gateway.<name>` as `assigned_mcp_gateway_<name>`:
 * the one of `@fundusstack/testing` 0.5 turns only the dot into `_` (FUN-279 moves to a version that
 * translates the slug's `-` as well).
 */
function withSpiceDbPermissionNames(fakePlatform: IFakePlatform): IFakePlatform {
  const { grantPermission } = fakePlatform;
  return {
    ...fakePlatform,
    grantPermission: (grant) =>
      grantPermission({ ...grant, permission: spiceDbPermissionNameOf(grant.permission) }),
  };
}

/** The port of a URL. */
function portOf(url: string): number {
  return Number(new URL(url).port);
}

/** Where a port of a container is on the Docker network. */
function containerPortOf(container: StartedTestContainer, port: number): PortTarget {
  return { host: container.getIpAddress(container.getNetworkNames()[0] ?? "bridge"), port };
}

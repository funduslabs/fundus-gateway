import { spiceDbPermissionNameOf } from "@fundusstack/mcp-gateway-contracts";
import {
  type FakePlatform,
  createServiceDatabase,
  saveOpenApiDocument,
  startFakePlatform,
  startPostgres,
  startValkey,
} from "@funduslabs/testing";
import { mkdtempSync } from "node:fs";
import type { StartedTestContainer } from "testcontainers";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { earlierManifest } from "../../src/shared/manifest/earlierManifest.ts";
import { startAzureKeyVaultStub } from "./azureKeyVault/startAzureKeyVaultStub.ts";
import { coverageDirectory } from "./coverageDirectory.ts";
import { exposeContainerPort, exposeHostPort, type PortTarget } from "./service/hostPorts.ts";
import { startStubContainer } from "./stubs/startStubContainer.ts";
import type { TestEnvironment } from "./interfaces/TestEnvironment.ts";
import { startGateway } from "./service/startGateway.ts";
import { waitForReadiness } from "./service/waitForReadiness.ts";
import { writeTestConfig } from "./service/writeTestConfig.ts";
import { testClientSecret } from "./testClientSecret.ts";
import { startTestVault } from "./vault/startTestVault.ts";
import { testVaultSecrets } from "./vault/testVaultSecrets.ts";

/**
 * Starts everything a test run needs: PostgreSQL with the gateway's
 * database and roles and the erasure journal's, Valkey, HashiCorp Vault
 * (with a database engine on that PostgreSQL) and the Azure Key Vault stub
 * for the gateways with secret providers, the container of the stub MCP and
 * authorization servers, the fake platform with its own SpiceDB and
 * the gateway's manifest, each reachable for the gateway containers
 * (`exposeContainerPort`, `exposeHostPort`), then the gateway image with a generated test
 * `fundus.config.yaml` and its Prometheus endpoint (`startGateway`). It waits until the gateway is
 * ready, points the fake platform's proxy at it and saves its
 * `/_openapi.json`, from which the response steps read the documented schemas.
 */
export async function startEnvironment(): Promise<TestEnvironment> {
  const runDirectory = mkdtempSync(join(tmpdir(), "fundus-service-mcp-gateway-test-"));
  const [postgres, valkey, fakePlatform, azureKeyVault, stubs] = await Promise.all([
    startPostgres({ database: "mcp_gateway" }),
    startValkey(),
    startFakePlatform({ manifest: earlierManifest, clientSecret: testClientSecret }).then(
      withSpiceDbPermissionNames,
    ),
    startAzureKeyVaultStub(testVaultSecrets.azureVault),
    startStubContainer(),
  ]);
  const journal = await createServiceDatabase({
    url: postgres.endpoint.url,
    database: "mcp_gateway_journal",
  });
  const vault = await startTestVault(postgres);
  // The data stores straight over the Docker network, the servers of this process through the tunnel.
  await Promise.all([
    exposeContainerPort(postgres.endpoint.port, containerPortOf(postgres.container, 5432)),
    exposeContainerPort(portOf(valkey.endpoint.url), containerPortOf(valkey.container, 6379)),
    exposeContainerPort(portOf(vault.vault.url), containerPortOf(vault.container, 8200)),
    exposeHostPort(portOf(fakePlatform.url)),
    exposeHostPort(portOf(azureKeyVault.url)),
  ]);
  const configFile = writeTestConfig({
    postgres: postgres.endpoint,
    journal,
    valkey: valkey.endpoint,
    fakePlatform,
    directory: runDirectory,
  });
  const service = await startGateway({ configFile, runDirectory });
  await waitForReadiness(service.port);
  fakePlatform.setProductUrl(`http://127.0.0.1:${service.port}`);
  await saveOpenApiDocument({ port: service.port, coverageDirectory });
  return {
    postgres: postgres.endpoint,
    journal,
    valkey: valkey.endpoint,
    containers: [postgres.container, valkey.container, vault.container],
    fakePlatform,
    vault: vault.vault,
    azureKeyVault,
    stubs,
    service,
    prometheusUrl: `http://127.0.0.1:${service.prometheusPort}/metrics`,
    runDirectory,
  };
}

/**
 * The fake platform, granting `mcp-gateway.<name>` as `assigned_mcp_gateway_<name>`:
 * the one of `@funduslabs/testing` 0.5 turns only the dot into `_` (FUN-279 moves to a version that
 * translates the slug's `-` as well).
 */
function withSpiceDbPermissionNames(fakePlatform: FakePlatform): FakePlatform {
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

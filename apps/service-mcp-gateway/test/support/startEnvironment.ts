import { manifest } from "@funduslabs/mcp-gateway-contracts";
import {
  createServiceDatabase,
  findFreePort,
  saveOpenApiDocument,
  startFakePlatform,
  startPostgres,
  startValkey,
} from "@funduslabs/testing";
import { mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startAzureKeyVaultStub } from "./azureKeyVault/startAzureKeyVaultStub.ts";
import { coverageDirectory } from "./coverageDirectory.ts";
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
 * for the gateways with secret providers, the fake platform with its own SpiceDB and
 * the gateway's manifest, then the gateway as a real process with a
 * generated test `fundus.config.yaml`, its Prometheus endpoint on a free
 * port. It waits until the gateway is
 * ready, points the fake platform's proxy at it and saves its
 * `/_openapi.json`, from which the response steps read the documented schemas.
 */
export async function startEnvironment(): Promise<TestEnvironment> {
  const runDirectory = mkdtempSync(join(tmpdir(), "fundus-service-mcp-gateway-test-"));
  const v8CoverageDirectory = join(coverageDirectory, "v8");
  mkdirSync(v8CoverageDirectory, { recursive: true });
  const [postgres, valkey, fakePlatform, azureKeyVault] = await Promise.all([
    startPostgres({ database: "mcp_gateway" }),
    startValkey(),
    startFakePlatform({ manifest, clientSecret: testClientSecret }),
    startAzureKeyVaultStub(testVaultSecrets.azureVault),
  ]);
  const prometheusPort = await findFreePort();
  const journal = await createServiceDatabase({
    url: postgres.endpoint.url,
    database: "mcp_gateway_journal",
  });
  const vault = await startTestVault(postgres);
  const configFile = writeTestConfig({
    postgres: postgres.endpoint,
    journal,
    valkey: valkey.endpoint,
    fakePlatform,
    directory: runDirectory,
    prometheusPort,
  });
  const port = await findFreePort();
  const service = await startGateway({ port, configFile, runDirectory, v8CoverageDirectory });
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
    service,
    prometheusUrl: `http://127.0.0.1:${prometheusPort}/metrics`,
    runDirectory,
    v8CoverageDirectory,
  };
}

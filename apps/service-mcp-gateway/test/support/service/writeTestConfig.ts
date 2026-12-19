import { postgresUrl } from "@fundusstack/testing";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { appDirectory } from "../appDirectory.ts";
import type { TestConfigInput } from "../interfaces/TestConfigInput.ts";
import { testTemplates } from "../testTemplates.ts";
import { testWebhookSecret } from "../testWebhookSecret.ts";
import { clientSecretVariable } from "./clientSecretVariable.ts";
import { databaseUrlOf } from "./databaseUrlOf.ts";
import { postgresInDockerNetwork } from "./inDockerNetwork.ts";
import { gatewayPorts } from "./gatewayPorts.ts";
import { ownerUrlOf } from "./ownerUrlOf.ts";
import { unreachableAddress } from "./unreachableAddress.ts";
import { testConnectionKeys } from "../testConnectionKeys.ts";
import { testSecrets } from "../testSecrets.ts";
import { writeMasterKeyFiles } from "./writeMasterKeyFiles.ts";
import { valkeyUrlOf } from "./valkeyUrlOf.ts";
import { wayOutPort } from "../stubs/wayOutPort.ts";

/** The vendor templates an installation adds through `templates.files` (FUN-87, FUN-86). */
const optInTemplateFiles = [
  join(appDirectory, "../../.docs/templates/servicenow.json"),
  join(appDirectory, "../../.docs/templates/microsoft-365.json"),
];

/**
 * Writes the `fundus.config.yaml` of a gateway container: the fake platform
 * as its platform, the application and migration roles of
 * the test PostgreSQL, the test Valkey, response validation on, a short
 * readiness timeout, an outbox dispatcher that polls every 100 ms, a
 * definition check of every approved server each second, upstream MCP servers over `http`
 * through the stub way out (`wayOutPort`, which reaches the stub servers on its loopback) with a call
 * timeout of 3 s, and a heartbeat on
 * forwarded MCP streams every 200 ms, the erasure
 * journal's database and the secret of the platform's deliveries. The client secret is a reference, as in production.
 * With `unreachable`, that dependency points at an address nothing listens
 * on; `databaseUrl` and `valkeyUrl` replace those URLs, `upstream` and `definitionChecks` add settings. The Prometheus
 * endpoint listens on every address of the container at `gatewayPorts.prometheus`, unless
 * `defaultTelemetry` leaves the `telemetry` section out. The catalog
 * templates (`templates`, else the test templates and the opt-in vendor templates of
 * `.docs/templates/`, listed as an installation lists them) are written as files next to it. The test secret
 * provider answers `testSecrets`, or the entries of `secrets`. People's tokens are encrypted with
 * `testConnectionKeys`, unless `connections` is `null`. `secrets` may add the Vault and Azure Key
 * Vault providers. Stored secrets are encrypted with the master key file of `k1` (`testMasterKeys`),
 * written next to it, unless `keyManagement` names other key files, a transit server or none
 * (`null`, which the gateway refuses to start with).
 * With `tls`, the gateway serves mutual TLS with those files and may reach the platform at an internal address.
 * Returns the file's path.
 */
export function writeTestConfig(input: TestConfigInput): string {
  const name = input.name ?? "fundus.config";
  const templateFiles = (input.templates ?? testTemplates).map((template, index) => {
    const file = join(input.directory, `${name}.template-${index + 1}.json`);
    writeFileSync(file, JSON.stringify(template, null, 2));
    return file;
  });
  const config = {
    products: {
      "mcp-gateway": {
        logLevel: "debug",
        platform: {
          baseUrl: input.fakePlatform.url,
          ...(input.unreachable === "platform" ? { url: `http://${unreachableAddress}` } : {}),
          clientSecret: `\${env:${clientSecretVariable}}`,
          webhookSecret: testWebhookSecret,
          ...(input.tls?.internalUrl === undefined ? {} : { internalUrl: input.tls.internalUrl }),
          ...(input.callerTokenCacheSize === undefined
            ? {}
            : { callerTokenCacheSize: input.callerTokenCacheSize }),
        },
        database: { url: databaseUrlOf(input), ownerUrl: ownerUrlOf(input) },
        valkey: { url: valkeyUrlOf(input) },
        http: { shouldValidateResponses: true, ...(input.tls === undefined ? {} : { tls: input.tls.files }) },
        durations: { readinessTimeout: "1s" },
        outbox: { poll: "100ms", retry: "200ms" },
        definitionChecks: { interval: "1s", poll: "100ms", lease: "30s", ...input.definitionChecks },
        wayOut: { url: input.wayOutUrl ?? `http://127.0.0.1:${wayOutPort}` },
        upstream: {
          isHttpAllowed: true,
          timeout: "3s",
          ...input.upstream,
        },
        mcp: { streamHeartbeat: "200ms" },
        templates: {
          files: input.templates === undefined ? [...templateFiles, ...optInTemplateFiles] : templateFiles,
        },
        secrets: {
          static: input.secrets?.static ?? testSecrets,
          ...(input.secrets?.vault === undefined ? {} : { vault: input.secrets.vault }),
          ...(input.secrets?.azureKeyVault === undefined
            ? {}
            : { azureKeyVault: input.secrets.azureKeyVault }),
        },
        ...keyManagementOf(input),
        ...(input.connections === null ? {} : { connections: { encryptionKeys: testConnectionKeys } }),
        ...(input.defaultTelemetry === true
          ? {}
          : { telemetry: { prometheus: { host: "0.0.0.0", port: gatewayPorts.prometheus } } }),
        audit: {
          sweeper: { poll: "200ms", grace: "1s" },
          reidentification: { sweepInterval: "200ms", ...input.reidentification },
          erasureJournal: {
            url: postgresUrl({
              endpoint: postgresInDockerNetwork(input.postgres),
              role: input.journal.application,
              database: input.journal.database,
            }),
            ownerUrl: postgresUrl({
              endpoint: postgresInDockerNetwork(input.postgres),
              role: input.journal.owner,
              database: input.journal.database,
            }),
          },
        },
      },
    },
  };
  const file = join(input.directory, `${name}.yaml`);
  // JSON is YAML.
  writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

/** The `keyManagement` section of the configuration, with the key files it names written. */
function keyManagementOf(input: TestConfigInput): { keyManagement?: unknown } {
  const requested =
    input.keyManagement === undefined ? { type: "file", active: "k1", keyIds: ["k1"] } : input.keyManagement;
  if (requested === null) return {};
  if (requested.type === "transit") return { keyManagement: requested };
  const { active, keyIds } = requested as { readonly active: string; readonly keyIds: readonly string[] };
  return { keyManagement: { type: "file", active, keys: writeMasterKeyFiles(input.directory, keyIds) } };
}

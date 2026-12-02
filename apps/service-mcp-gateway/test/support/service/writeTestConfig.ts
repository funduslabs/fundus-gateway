import { postgresUrl } from "@funduslabs/testing";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TestConfigInput } from "../interfaces/TestConfigInput.ts";
import { clientSecretVariable } from "./clientSecretVariable.ts";
import { unreachableAddress } from "./unreachableAddress.ts";
import { valkeyUrlOf } from "./valkeyUrlOf.ts";

/**
 * Writes the `fundus.config.yaml` of a gateway process: the fake platform
 * as its platform (mode `single`), the application role of the test
 * PostgreSQL, the test Valkey, response validation on and a short
 * readiness timeout. The client secret is a reference, as in production.
 * With `unreachable`, that dependency points at an address nothing listens
 * on; `valkeyUrl` replaces the Valkey URL. Returns the file's path.
 */
export function writeTestConfig(input: TestConfigInput): string {
  const databaseUrl = postgresUrl({ endpoint: input.postgres, role: input.postgres.application });
  const config = {
    products: {
      "mcp-gateway": {
        logLevel: "debug",
        platform: {
          tenancy: "single",
          baseUrl: input.fakePlatform.url,
          ...(input.unreachable === "platform" ? { url: `http://${unreachableAddress}` } : {}),
          clientSecret: `\${env:${clientSecretVariable}}`,
        },
        database: {
          url:
            input.unreachable === "database"
              ? `postgres://gateway@${unreachableAddress}/gateway`
              : databaseUrl,
        },
        valkey: { url: valkeyUrlOf(input) },
        http: { validateResponses: true },
        durations: { readinessTimeout: "1s" },
      },
    },
  };
  const file = join(input.directory, `${input.name ?? "fundus.config"}.yaml`);
  // JSON is YAML.
  writeFileSync(file, JSON.stringify(config, null, 2));
  return file;
}

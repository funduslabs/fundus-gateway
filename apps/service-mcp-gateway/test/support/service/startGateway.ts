import { type ServiceProcess, startServiceProcess } from "@funduslabs/testing";
import { join } from "node:path";
import { appDirectory } from "../appDirectory.ts";
import type { GatewayProcessInput } from "../interfaces/GatewayProcessInput.ts";
import { testClientSecret } from "../testClientSecret.ts";
import { clientSecretVariable } from "./clientSecretVariable.ts";

/**
 * Starts the gateway as a real process from its build output
 * (`.output/server/index.mjs`, written by `pnpm build`), in its app folder
 * with the given configuration, and waits until it is live.
 */
export function startGateway(input: GatewayProcessInput): Promise<ServiceProcess> {
  return startServiceProcess({
    entry: join(appDirectory, ".output", "server", "index.mjs"),
    workingDirectory: appDirectory,
    port: input.port,
    environment: { FUNDUS_CONFIG: input.configFile, [clientSecretVariable]: testClientSecret },
    runDirectory: input.runDirectory,
    v8CoverageDirectory: input.v8CoverageDirectory,
    ...(input.name === undefined ? {} : { name: input.name }),
  });
}

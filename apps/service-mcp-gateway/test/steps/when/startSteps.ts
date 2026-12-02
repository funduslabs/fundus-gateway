import { When } from "@cucumber/cucumber";
import { findFreePort } from "@funduslabs/testing";
import type { GatewayWorld } from "../../support/GatewayWorld.ts";
import { startGateway } from "../../support/service/startGateway.ts";
import { writeTestConfig } from "../../support/service/writeTestConfig.ts";

When(
  /^a gateway starts with the (Valkey|database) URL "([^"]*)"$/,
  { timeout: 60_000 },
  async function (this: GatewayWorld, dependency: string, url: string) {
    const { environment } = this;
    const name = `invalid-config-${this.replicas.length + 1}`;
    const configFile = writeTestConfig({
      postgres: environment.postgres,
      valkey: environment.valkey,
      fakePlatform: environment.fakePlatform,
      directory: environment.runDirectory,
      name,
      ...(dependency === "Valkey" ? { valkeyUrl: url } : { databaseUrl: url }),
    });
    try {
      const replica = await startGateway({
        port: await findFreePort(),
        configFile,
        runDirectory: environment.runDirectory,
        v8CoverageDirectory: environment.v8CoverageDirectory,
        name,
      });
      this.replicas.push(replica);
    } catch (error) {
      // startServiceProcess fails with the process's log when it exits early.
      this.failedStart = error instanceof Error ? error.message : String(error);
    }
  },
);

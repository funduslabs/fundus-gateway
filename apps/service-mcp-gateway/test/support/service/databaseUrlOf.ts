import { postgresUrl } from "@fundusstack/testing-sdk/environment";
import type { TestConfigInput } from "../interfaces/TestConfigInput.ts";
import { postgresInDockerNetwork } from "./inDockerNetwork.ts";
import { unreachableAddress } from "./unreachableAddress.ts";

/** The database URL a test configuration names: the given one, an unreachable one or the application role of the test PostgreSQL. */
export function databaseUrlOf(input: TestConfigInput): string {
  if (input.databaseUrl !== undefined) return input.databaseUrl;
  if (input.unreachable === "database") return `postgres://gateway@${unreachableAddress}/gateway`;
  return postgresUrl({ endpoint: postgresInDockerNetwork(input.postgres), role: input.postgres.application });
}

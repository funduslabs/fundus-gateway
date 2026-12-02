import { postgresUrl } from "@funduslabs/testing";
import type { TestConfigInput } from "../interfaces/TestConfigInput.ts";
import { unreachableAddress } from "./unreachableAddress.ts";

/** The migration role's URL a test configuration names: an unreachable one or the owner role of the test PostgreSQL. */
export function ownerUrlOf(input: TestConfigInput): string {
  if (input.unreachable === "database") return `postgres://gateway_owner@${unreachableAddress}/gateway`;
  return postgresUrl({ endpoint: input.postgres, role: input.postgres.owner });
}

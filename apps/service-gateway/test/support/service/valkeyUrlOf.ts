import type { TestConfigInput } from "../interfaces/TestConfigInput.ts";
import { valkeyInDockerNetwork } from "./inDockerNetwork.ts";
import { unreachableAddress } from "./unreachableAddress.ts";

/** The Valkey URL a test configuration names: the given one, an unreachable one or the test Valkey. */
export function valkeyUrlOf(input: TestConfigInput): string {
  if (input.valkeyUrl !== undefined) return input.valkeyUrl;
  return input.unreachable === "valkey"
    ? `redis://${unreachableAddress}`
    : valkeyInDockerNetwork(input.valkey).url;
}

import { BlockList, isIP } from "node:net";
import { createAddressGuard, resolveHostAddresses, type AddressGuard } from "@funduslabs/server";
import type { UpstreamGuard } from "./interfaces/UpstreamGuard.ts";
import type { UpstreamGuardInput } from "./interfaces/UpstreamGuardInput.ts";
import { upstreamError } from "./upstreamError.ts";

/** Loopback, for `allowLoopback`. */
const loopback = new BlockList();
loopback.addSubnet("127.0.0.0", 8, "ipv4");
loopback.addAddress("::1", "ipv6");

/**
 * Keeps the address guard of upstream connections current (ADR 0002
 * §6.4): the fixed block list of `@funduslabs/server` plus every address
 * of the gateway's own infrastructure, resolved at start and again every
 * `refreshIntervalMs`. A host that fails to resolve keeps its last known
 * addresses; a change creates a new guard, so the client drops its pooled
 * connections.
 */
export function createUpstreamGuard(input: UpstreamGuardInput): UpstreamGuard {
  const known = new Map<string, readonly string[]>();
  let guard: AddressGuard | undefined;
  let addresses: readonly string[] = [];

  const refresh = async (): Promise<void> => {
    await Promise.all(
      input.protectedHosts.map(async (host) => {
        try {
          known.set(
            host,
            (await resolveHostAddresses([host]))
              .map((address) => address.split("%")[0] ?? address)
              .filter((address) => isIP(address) !== 0),
          );
        } catch (error) {
          input.onResolveFailed?.(host, error);
        }
      }),
    );
    if (known.size < new Set(input.protectedHosts).size) return;
    const next = [...new Set([...known.values()].flat())]
      .filter((address) => !(input.allowLoopback === true && isLoopback(address)))
      .toSorted();
    if (guard !== undefined && next.join() === addresses.join()) return;
    const changed = guard !== undefined;
    addresses = next;
    guard = createAddressGuard({
      forbidden: next,
      ...(input.allowLoopback === true ? { allowLoopback: true } : {}),
    });
    if (changed) input.onChanged?.(next);
  };

  let running = refresh();
  const timer = setInterval(() => {
    running = running.then(refresh);
  }, input.refreshIntervalMs ?? 60_000);
  timer.unref();

  return {
    async current() {
      await running;
      if (guard === undefined) {
        throw upstreamError(
          "upstream_guard_unavailable",
          "The addresses of the gateway's own infrastructure are not known yet.",
        );
      }
      return guard;
    },
    protectedAddresses: () => addresses,
    close: () => clearInterval(timer),
  };
}

/** Whether an address is loopback, IPv4 written as IPv6 included. */
function isLoopback(address: string): boolean {
  return loopback.check(address, address.includes(":") ? "ipv6" : "ipv4");
}

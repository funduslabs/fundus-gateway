import { TestContainers } from "testcontainers";

/** Where a gateway container's loopback port leads: a host and port of the Docker network. */
export interface PortTarget {
  readonly host: string;
  readonly port: number;
}

/** The test machine, as Testcontainers names it in a container. */
const TEST_MACHINE = "host.testcontainers.internal";

/** The ports every gateway container reaches on its loopback, and where each leads. */
const ports = new Map<number, PortTarget>();

/** Called with each port added later: the running gateway containers forward it too. */
const listeners = new Set<(port: number, target: PortTarget) => Promise<void>>();

/** Adds a port to every gateway container's loopback. */
async function addPort(port: number, target: PortTarget): Promise<void> {
  ports.set(port, target);
  await Promise.all([...listeners].map((listener) => listener(port, target)));
}

/**
 * Makes a port of the test machine reachable for the gateway containers as
 * `127.0.0.1:<port>`, the address the test configuration and the scenarios
 * name it with: a server of the test process (the fake platform, the Azure
 * Key Vault stub). Testcontainers tunnels it to `host.testcontainers.internal`, and
 * each gateway's loopback forwarder (`startGateway`) passes it on.
 */
export async function exposeHostPort(port: number): Promise<void> {
  if (ports.has(port)) return;
  await TestContainers.exposeHostPorts(port);
  await addPort(port, { host: TEST_MACHINE, port });
}

/**
 * Makes the port of another container reachable for the gateway containers
 * as `127.0.0.1:<port>`, straight over the Docker network rather than
 * through the tunnel: a data store of the run at its mapped port, which the
 * test configuration names, leads to its own port in the container, and a
 * stub server of the stub container (`startStubContainer`) to its port there.
 */
export async function exposeContainerPort(port: number, target: PortTarget): Promise<void> {
  await addPort(port, target);
}

/** Where a port of the gateway containers' loopback leads straight over the Docker network, if it does. */
export function containerTargetOf(port: number): PortTarget | undefined {
  const target = ports.get(port);
  return target === undefined || target.host === TEST_MACHINE ? undefined : target;
}

/**
 * Calls the listener with every port added so far and each one added
 * from now on; returns the function that ends the subscription.
 */
export async function followHostPorts(
  listener: (port: number, target: PortTarget) => Promise<void>,
): Promise<() => void> {
  listeners.add(listener);
  await Promise.all([...ports].map(([port, target]) => listener(port, target)));
  return () => listeners.delete(listener);
}

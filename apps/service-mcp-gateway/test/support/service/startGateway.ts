import { createWriteStream, readFileSync } from "node:fs";
import { join } from "node:path";
import { request as httpsRequest } from "node:https";
import { setTimeout as delay } from "node:timers/promises";
import { GenericContainer, type StartedTestContainer, Wait } from "testcontainers";
import type { GatewayContainer } from "../interfaces/GatewayContainer.ts";
import type { GatewayProcessInput } from "../interfaces/GatewayProcessInput.ts";
import { testClientSecret } from "../testClientSecret.ts";
import { clientSecretVariable } from "./clientSecretVariable.ts";
import { followHostPorts, type PortTarget } from "./hostPorts.ts";
import { gatewayImage } from "./gatewayImage.ts";
import { gatewayPorts } from "./gatewayPorts.ts";
import { nodeImage } from "./nodeImage.ts";

/** Where the forwarder's script lies in its container. */
const FORWARDER_SCRIPT = "/forwarder/forwardLoopback.mts";

/** How long a gateway may take until it is live. */
const LIVE_TIMEOUT_MS = 60_000;

/**
 * Starts the gateway image (`gatewayImage`, built from the Dockerfile by
 * `pnpm test:features`) with Testcontainers and the given configuration, and
 * waits until it is live; it fails with the gateway's log when the container
 * exits first. The gateway runs in the network namespace of a loopback
 * forwarder (`forwardLoopback.ts`), which publishes its ports and passes every
 * port of `exposeHostPort` and `exposeContainerPort` on, so the configuration and
 * the scenarios name every address as `127.0.0.1:<port>` on both sides. The
 * configuration and its template and master key files are copied to the same paths in the
 * container. The log goes to `<name>.log` in the run's folder.
 */
export async function startGateway(input: GatewayProcessInput): Promise<GatewayContainer> {
  const name = input.name ?? "service";
  const forwarderContainer = new ForwarderContainer()
    .withCopyFilesToContainer([
      { source: join(import.meta.dirname, "forwardLoopback.ts"), target: FORWARDER_SCRIPT },
    ])
    .withEnvironment({ CONTROL_PORT: String(gatewayPorts.control) })
    .withExposedPorts(gatewayPorts.http, gatewayPorts.prometheus, gatewayPorts.control)
    .withCommand(["node", FORWARDER_SCRIPT])
    // The gateway's ports open only once it runs in this namespace.
    .withWaitStrategy(Wait.forHttp("/", gatewayPorts.control).forStatusCode(404));
  if (input.network !== undefined) {
    forwarderContainer.withNetwork(input.network.network).withNetworkAliases(input.network.alias);
  }
  const forwarder = await forwarderContainer.start();
  const controlUrl = `http://${forwarder.getHost()}:${forwarder.getMappedPort(gatewayPorts.control)}`;
  const forward = async (port: number, target: PortTarget): Promise<void> => {
    const response = await fetch(`${controlUrl}/ports/${port}?to=${target.host}:${target.port}`, {
      method: "POST",
    });
    if (!response.ok)
      throw new Error(`The forwarder of ${name} cannot forward ${port}: ${await response.text()}`);
  };
  const unfollow = await followHostPorts(forward);

  const logFile = join(input.runDirectory, `${name}.log`);
  const log = createWriteStream(logFile);
  // Complete once the container exited and its log is written.
  const exited = new Promise<void>((resolve) => log.on("finish", resolve));
  let hasExited = false;
  void exited.then(() => {
    hasExited = true;
  });
  let gateway: StartedTestContainer;
  try {
    gateway = await inNamespaceOf(new GenericContainer(gatewayImage))
      .withNetworkMode(`container:${forwarder.getId()}`)
      .withEnvironment({
        FUNDUS_CONFIG: input.configFile,
        [clientSecretVariable]: testClientSecret,
        PORT: String(gatewayPorts.http),
      })
      .withCopyContentToContainer(filesOf(input.configFile))
      .withLogConsumer((stream) => stream.pipe(log))
      // Not the image's health check: a gateway cut off from a dependency on purpose is never healthy, and
      // one that does not start must fail with its log, which the loop below reads.
      .withWaitStrategy(Wait.forListeningPorts())
      .start();
  } catch (error) {
    unfollow();
    await forwarder.stop();
    throw error;
  }
  const port = forwarder.getMappedPort(gatewayPorts.http);
  const stop = async (): Promise<void> => {
    unfollow();
    await gateway.stop();
    await forwarder.stop();
  };
  const deadline = Date.now() + LIVE_TIMEOUT_MS;
  while (!(await isLive(forwarder.getHost(), port, input.isTls === true))) {
    if (hasExited || Date.now() > deadline) {
      await stop();
      await exited;
      throw new Error(`The gateway ${name} did not become live:\n${readFileSync(logFile, "utf8")}`);
    }
    await delay(100);
  }
  return {
    port,
    prometheusPort: forwarder.getMappedPort(gatewayPorts.prometheus),
    logFile,
    stop,
    insideUrl: (url) => `${controlUrl}/inside?url=${encodeURIComponent(url)}`,
  };
}

/**
 * The loopback forwarder's container. The connections of its namespace, the
 * gateway's included, take their local ports from 10000 to 19999, below the
 * ports of the test machine (from 32768 on Linux and Docker, 49152 on macOS),
 * so a port it is asked to forward is never one of its own connections.
 */
class ForwarderContainer extends GenericContainer {
  constructor() {
    super(nodeImage);
    this.hostConfig.Sysctls = { "net.ipv4.ip_local_port_range": "10000 19999" };
  }
}

/**
 * Testcontainers gives every container but its own helpers the host entry
 * `host.testcontainers.internal` and its tunnel's network, which Docker
 * refuses for a container in the network namespace of another; the gateway
 * needs neither, so it is started as a helper would be.
 */
function inNamespaceOf(container: GenericContainer): GenericContainer {
  Object.defineProperty(container, "isHelperContainer", { value: () => true });
  return container;
}

/**
 * The configuration and the template and master key files it names, to copy to the same paths in the
 * container.
 */
function filesOf(configFile: string): { content: string; target: string; mode: number }[] {
  const content = readFileSync(configFile, "utf8");
  const config = JSON.parse(content) as {
    products: Record<
      string,
      {
        templates?: { files?: readonly string[] };
        keyManagement?: { type: string; keys?: Readonly<Record<string, string>> };
        http?: { tls?: Readonly<Record<string, string>> };
      }
    >;
  };
  const products = Object.values(config.products);
  const templates = products.flatMap((product) => product.templates?.files ?? []);
  const masterKeys = products.flatMap((product) =>
    product.keyManagement?.type === "file" ? Object.values(product.keyManagement.keys ?? {}) : [],
  );
  const tlsFiles = products.flatMap((product) => {
    const tls = product.http?.tls;
    return tls === undefined ? [] : [tls["certificateFile"], tls["privateKeyFile"], tls["authorityFile"]];
  });
  return [configFile, ...templates, ...masterKeys, ...tlsFiles.filter((file) => file !== undefined)].map(
    (file) => ({
      content: readFileSync(file, "utf8"),
      target: file,
      // The gateway runs as another user than the one the files are copied as.
      mode: 0o644,
    }),
  );
}

/**
 * Whether the gateway answers its liveness probe; over HTTPS with `isTls`,
 * without a client certificate and without checking the gateway's, as the
 * kubelet probes.
 */
async function isLive(host: string, port: number, isTls: boolean): Promise<boolean> {
  if (isTls) return isLiveOverTls(host, port);
  try {
    const response = await fetch(`http://${host}:${port}/api/mcp-gateway/v1/health/live`, {
      signal: AbortSignal.timeout(1000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/** Whether the gateway answers its liveness probe over HTTPS. */
function isLiveOverTls(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = httpsRequest(
      {
        host,
        port,
        path: "/api/mcp-gateway/v1/health/live",
        rejectUnauthorized: false,
        agent: false,
        timeout: 1000,
      },
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      },
    );
    probe.on("timeout", () => probe.destroy());
    probe.on("error", () => resolve(false));
    probe.end();
  });
}

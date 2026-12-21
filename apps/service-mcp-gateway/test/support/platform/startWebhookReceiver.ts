import { fileURLToPath } from "node:url";
import { GenericContainer, type StartedNetwork, Wait } from "testcontainers";
import type { WebhookReceiver } from "../interfaces/WebhookReceiver.ts";
import { nodeImage } from "../service/nodeImage.ts";

/** The receiver's script: plain Node, no dependencies. */
const RECEIVER_SOURCES = fileURLToPath(new URL("receiver", import.meta.url));

/** Its name on the run's network. */
const RECEIVER_NAME = "webhook-receiver";

/** The port it listens on, in its container. */
const RECEIVER_PORT = 8080;

/**
 * Starts the recording webhook endpoint of the real platform
 * (`receiver/serveWebhookReceiver.ts`) on the run's network as
 * `webhook-receiver`, where the platform's deliveries reach it through
 * `service-gateway`'s way out; the test machine reads what it recorded
 * through its published port.
 */
export async function startWebhookReceiver(network: StartedNetwork): Promise<WebhookReceiver> {
  const container = await new GenericContainer(nodeImage)
    .withNetwork(network)
    .withNetworkAliases(RECEIVER_NAME)
    .withCopyDirectoriesToContainer([{ source: RECEIVER_SOURCES, target: "/receiver" }])
    .withEnvironment({ PORT: String(RECEIVER_PORT) })
    .withExposedPorts(RECEIVER_PORT)
    .withCommand(["node", "/receiver/serveWebhookReceiver.ts"])
    .withWaitStrategy(Wait.forHttp("/", RECEIVER_PORT).forStatusCode(404))
    .start();
  const controlUrl = `http://${container.getHost()}:${container.getMappedPort(RECEIVER_PORT)}`;
  return {
    url: `http://${RECEIVER_NAME}:${RECEIVER_PORT}/events`,
    eventsOf: async (tenantId) => {
      const response = await fetch(`${controlUrl}/events?tenantId=${encodeURIComponent(tenantId)}`);
      if (!response.ok) throw new Error(`The webhook receiver answered ${response.status}.`);
      return (await response.json()) as Awaited<ReturnType<WebhookReceiver["eventsOf"]>>;
    },
    stop: async () => {
      await container.stop();
    },
  };
}

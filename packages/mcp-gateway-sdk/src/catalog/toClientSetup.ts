import { jsonApi } from "../http/jsonApi.ts";
import type { ClientSetup } from "../interfaces/ClientSetup.ts";

/** The clients a setup configures, each with the scheme its install link must use (`null`: none). */
const CLIENTS: Readonly<Record<string, string | null>> = {
  claude: null,
  cursor: "cursor:",
  vscode: "vscode:",
  generic: null,
};

/** Whether a value is a client's configuration whose install link, if any, opens `scheme`. */
function isClientConfiguration(value: unknown, scheme: string | null): boolean {
  if (typeof value !== "object" || value === null) return false;
  const client = value as Record<string, unknown>;
  const { installUrl } = client;
  return (
    (client.configPath === null || typeof client.configPath === "string") &&
    typeof client.config === "object" &&
    client.config !== null &&
    !Array.isArray(client.config) &&
    (client.command === null || typeof client.command === "string") &&
    (installUrl === null ||
      (scheme !== null &&
        typeof installUrl === "string" &&
        URL.canParse(installUrl) &&
        new URL(installUrl).protocol === scheme))
  );
}

/**
 * The client setup of a `client-setups` resource object. Its `mcpUrl`
 * must be the virtual server's MCP path at `origin`, the tenant origin the
 * client calls, and each install link must open its own client; anything
 * else is a malformed answer of `operation`.
 */
export function toClientSetup(value: unknown, operation: string, origin: string): ClientSetup {
  const setup = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "client-setups" });
  const clients = setup.clients as Record<string, unknown> | null | undefined;
  if (
    typeof setup.name !== "string" ||
    typeof setup.slug !== "string" ||
    // The documented URL only: an answer must not send clients to another origin.
    setup.mcpUrl !== new URL(`/api/mcp-gateway/mcp/${setup.slug}`, origin).href ||
    typeof clients !== "object" ||
    clients === null ||
    !Object.entries(CLIENTS).every(([name, scheme]) => isClientConfiguration(clients[name], scheme))
  ) {
    throw jsonApi.malformedAnswer(operation);
  }
  return setup as unknown as ClientSetup;
}

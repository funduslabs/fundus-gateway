import { fileURLToPath } from "node:url";
import { GenericContainer, Wait } from "testcontainers";
import type { AuthorizationServerStub } from "../interfaces/AuthorizationServerStub.ts";
import type { McpServerStub } from "../interfaces/McpServerStub.ts";
import type { StubContainer } from "../interfaces/StubContainer.ts";
import { exposeContainerPort } from "../service/hostPorts.ts";
import { nodeImage } from "../service/nodeImage.ts";
import { wayOutPort } from "./wayOutPort.ts";

/** The stub servers the container runs: plain Node, no dependencies. */
const STUB_SOURCES = fileURLToPath(new URL("servers", import.meta.url));

/** The control port of the container's `serveStubs.ts`. */
const CONTROL_PORT = 9900;

/**
 * The ports of the stub servers: as many as one scenario may hold at once
 * and one for each legacy MCP server of the run, whose port is not reused,
 * above the ports of the gateway containers' own connections (`startGateway`)
 * and below every ephemeral range.
 */
const STUB_PORTS = { first: 20_000, last: 20_031 };

/**
 * Starts the container of the stub MCP servers and stub OAuth authorization
 * servers of this Cucumber process: plain Node running `servers/serveStubs.ts` (06 Testing § 6.3 (8)). Every stub port
 * is forwarded to every gateway container as `127.0.0.1:<port>`, the address
 * the stub servers name in their URLs, so the gateway reaches them as the
 * configuration and the scenarios say; the test machine reaches only the
 * control port. The stub way out (`startStubWayOut`) listens at
 * `wayOutPort` and passes the gateway's calls on to the stub servers.
 */
export async function startStubContainer(): Promise<StubContainer> {
  const ports = Array.from(
    { length: STUB_PORTS.last - STUB_PORTS.first + 1 },
    (_, index) => STUB_PORTS.first + index,
  );
  const container = await new GenericContainer(nodeImage)
    .withCopyDirectoriesToContainer([{ source: STUB_SOURCES, target: "/stubs" }])
    .withEnvironment({
      CONTROL_PORT: String(CONTROL_PORT),
      STUB_PORTS: `${STUB_PORTS.first}-${STUB_PORTS.last}`,
      WAY_OUT_PORT: String(wayOutPort),
    })
    .withExposedPorts(CONTROL_PORT)
    .withCommand(["node", "/stubs/serveStubs.ts"])
    .withWaitStrategy(Wait.forHttp("/", CONTROL_PORT).forStatusCode(404))
    .start();
  const network = container.getNetworkNames()[0] ?? "bridge";
  const address = container.getIpAddress(network);
  await Promise.all([...ports, wayOutPort].map((port) => exposeContainerPort(port, { host: address, port })));
  const controlUrl = `http://${container.getHost()}:${container.getMappedPort(CONTROL_PORT)}`;

  /** Calls the control API and returns its JSON answer, if any. */
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const response = await fetch(`${controlUrl}${path}`, {
      method,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok)
      throw new Error(`The stub container refused ${method} ${path}: ${await response.text()}`);
    return (response.status === 204 ? undefined : await response.json()) as T;
  };

  return {
    async startMcpServer({ authorizationServer, ...input }) {
      const { id, url } = await call<{ id: number; url: string }>("POST", "/mcp-servers", {
        ...input,
        ...(authorizationServer === undefined ? {} : { authorizationServer: authorizationServer.id }),
      });
      const path = `/mcp-servers/${id}`;
      let closed: Promise<void> | undefined;
      const server: McpServerStub = {
        url,
        requests: () => call("GET", `${path}/requests`),
        closedEarly: () => call("GET", `${path}/closed-early`),
        setTools: (tools) => call("PUT", `${path}/tools`, tools),
        redirect: (redirect) => call("PUT", `${path}/redirect`, redirect),
        endSessions: () => call("POST", `${path}/end-sessions`),
        setLegacy: (legacy) => call("PUT", `${path}/legacy`, { legacy }),
        // A step may stop it before the scenario's end closes it; what it recorded stays readable.
        close: () => (closed ??= call("DELETE", path)),
      };
      return server;
    },
    async startAuthorizationServer(input = {}) {
      const { id, issuer } = await call<{ id: number; issuer: string }>(
        "POST",
        "/authorization-servers",
        input,
      );
      const path = `/authorization-servers/${id}`;
      let closed: Promise<void> | undefined;
      const server: AuthorizationServerStub = {
        id,
        issuer,
        tokenRequests: () => call("GET", `${path}/token-requests`),
        registeredClients: () => call("GET", `${path}/registered-clients`),
        issuedTokens: () => call("GET", `${path}/issued-tokens`),
        revokedSubjects: () => call("GET", `${path}/revoked-subjects`),
        addClient: (client) => call("POST", `${path}/clients`, client),
        subjectOf: async (token) =>
          (
            await call<{ subject: string | null }>(
              "GET",
              `${path}/subject?token=${encodeURIComponent(token)}`,
            )
          ).subject ?? undefined,
        setDecision: (decision) => call("PUT", `${path}/decision`, decision),
        expireAccessTokens: () => call("POST", `${path}/expire-access-tokens`),
        endGrants: (subject) => call("POST", `${path}/end-grants`, subject === undefined ? {} : { subject }),
        // A step may stop it before the scenario's end closes it; what it recorded stays readable.
        close: () => (closed ??= call("DELETE", path)),
      };
      return server;
    },
    get: (url, headers) => call("POST", "/get", { url, headers }),
    wayOutCalls: () => call("GET", "/way-out/calls"),
    clearWayOutCalls: () => call("DELETE", "/way-out/calls"),
    stop: async () => {
      await container.stop();
    },
  };
}

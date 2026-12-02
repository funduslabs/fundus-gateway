/**
 * Ports, addresses and fixed test values of the benchmark. Everything
 * listens on 127.0.0.1; the containers' host ports are in `compose.yaml`.
 * The secrets are benchmark values only.
 */
export const settings = {
  platformPort: 47300,
  gatewayPort: 47301,
  upstreamPort: 47302,
  receiverPort: 47303,
  platformUrl: "http://127.0.0.1:47300",
  gatewayUrl: "http://127.0.0.1:47301",
  upstreamUrl: "http://127.0.0.1:47302",
  receiverUrl: "http://127.0.0.1:47303",
  postgres: { host: "127.0.0.1", port: 47432 },
  spiceDb: { url: "http://127.0.0.1:47443", presharedKey: "bench-key" },
  valkeyUrl: "redis://127.0.0.1:47379",
  mailpit: { smtpPort: 47025, apiUrl: "http://127.0.0.1:47825" },
  productSlug: "mcp-gateway",
  productSecret: "bench-product-secret",
  operatorEmail: "operator@bench.test",
  ownerEmail: "owner@bench.test",
  tenantSlug: "bench",
  virtualServer: "vs_bench",
  serverId: "srv_bench",
  toolId: "tool_bench",
  eventType: "mcp_gateway.tool_called",
} as const;

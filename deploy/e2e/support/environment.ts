/**
 * Where the bundle runs (`deploy/compose.yaml`): the installation's one
 * origin, Mailpit and the stubs' control port, with the ports of
 * `FUNDUS_PORT`, `MAILPIT_PORT` and `E2E_STUB_CONTROL_PORT`.
 */
export const environment = {
  baseUrl: process.env["E2E_BASE_URL"] ?? `http://fundus.localhost:${process.env["FUNDUS_PORT"] ?? "3000"}`,
  /** The port of `e2e/compose.yaml` that changes the tools of the template's stub MCP server. */
  stubControlUrl: `http://127.0.0.1:${process.env["E2E_STUB_CONTROL_PORT"] ?? "4101"}`,
  mailpitUrl: process.env["E2E_MAILPIT_URL"] ?? `http://127.0.0.1:${process.env["MAILPIT_PORT"] ?? "8025"}`,
  /** The operator of `fundus.config.yaml` (`platform.operators`). */
  operatorEmail: "operator@example.com",
  ownerEmail: "owner@example.com",
} as const;

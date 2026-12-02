/**
 * Where the bundle runs (`deploy/compose.yaml`): the installation's one
 * origin and Mailpit, with the ports of `FUNDUS_PORT` and `MAILPIT_PORT`.
 */
export const environment = {
  baseUrl: process.env["E2E_BASE_URL"] ?? `http://fundus.localhost:${process.env["FUNDUS_PORT"] ?? "3000"}`,
  mailpitUrl: process.env["E2E_MAILPIT_URL"] ?? `http://127.0.0.1:${process.env["MAILPIT_PORT"] ?? "8025"}`,
  /** The operator of `fundus.config.yaml` (`platform.operators`). */
  operatorEmail: "operator@example.com",
  ownerEmail: "owner@example.com",
} as const;

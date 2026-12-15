/**
 * Where the installation runs (`deploy/compose.yaml`): its one origin and
 * Mailpit, with the ports of `FUNDUS_PORT` and `MAILPIT_PORT`, or the URLs
 * of `INSTALLATION_URL` and `INSTALLATION_MAILPIT_URL`.
 */
export const environment = {
  baseUrl:
    process.env["INSTALLATION_URL"] ?? `http://fundus.localhost:${process.env["FUNDUS_PORT"] ?? "3000"}`,
  mailpitUrl:
    process.env["INSTALLATION_MAILPIT_URL"] ?? `http://127.0.0.1:${process.env["MAILPIT_PORT"] ?? "8025"}`,
  /** The operator of `fundus.config.yaml` (`platform.operators`). */
  operatorEmail: "operator@example.com",
  ownerEmail: "owner@example.com",
} as const;

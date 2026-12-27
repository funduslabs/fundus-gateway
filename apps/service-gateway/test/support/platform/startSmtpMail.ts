import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  findFreePort,
  type IMailpitEndpoint,
  startServiceContainer,
} from "@fundusstack/testing-sdk/environment";
import type { StartedNetwork } from "testcontainers";
import { testMailSigningSecret } from "../testMailSigningSecret.ts";
import { platformImages } from "./platformImages.ts";

/** Input of `startSmtpMail`: the run's network and folder, and the Mailpit it hands the mails to. */
export interface SmtpMailInput {
  readonly network: StartedNetwork;
  readonly runDirectory: string;
  readonly mailpit: IMailpitEndpoint;
}

/** The SMTP mail service of a run: where the platform reaches it, and how to stop it. */
export interface SmtpMail {
  /** The URL of the mail service on the run's network, `platform.mail.service.url`. */
  readonly url: string;
  readonly stop: () => Promise<void>;
}

/**
 * Starts the published image of the SMTP mail service, the one the Compose
 * bundle pins (`platformImages`), on the run's network as `smtp-mail`: it
 * checks the platform's signature with `testMailSigningSecret` and hands
 * every mail to the run's Mailpit, as the bundle runs it.
 */
export async function startSmtpMail(input: SmtpMailInput): Promise<SmtpMail> {
  const configFile = join(input.runDirectory, "smtp-mail.yaml");
  const smtp = { host: input.mailpit.network?.smtpHost ?? "", port: input.mailpit.network?.smtpPort ?? 0 };
  const config = {
    "smtp-mail": { signingSecret: "${env:MAIL_SIGNING_SECRET}", smtp: { ...smtp, isTlsRequired: false } },
  };
  writeFileSync(configFile, JSON.stringify({ extensions: config }, null, 2));
  const service = await startServiceContainer({
    image: platformImages().smtpMail,
    network: input.network,
    port: await findFreePort(),
    environment: { FUNDUS_CONFIG: configFile, MAIL_SIGNING_SECRET: testMailSigningSecret },
    files: [configFile],
    runDirectory: input.runDirectory,
    name: "smtp-mail",
    livenessPath: "/api/smtp-mail/v1/health/live",
  });
  return { url: `http://${service.host}:${service.port}/api/smtp-mail/v1`, stop: service.stop };
}

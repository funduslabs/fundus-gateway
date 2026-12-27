import { readFileSync } from "node:fs";
import { join } from "node:path";
import { appDirectory } from "../appDirectory.ts";

/** The Compose bundle, whose defaults pin the platform's images by version and digest. */
const COMPOSE_FILE = join(appDirectory, "../../deploy/compose.yaml");

/**
 * The images of `service-platform`, `service-proxy` and `service-smtp-mail`
 * the tests run: the ones the Compose bundle pins (`FUNDUS_PLATFORM_IMAGE`,
 * `FUNDUS_PROXY_IMAGE`, `FUNDUS_SMTP_MAIL_IMAGE`), so that a move to
 * another platform changes one place.
 */
export function platformImages(): {
  readonly platform: string;
  readonly proxy: string;
  readonly smtpMail: string;
} {
  const compose = readFileSync(COMPOSE_FILE, "utf8");
  return {
    platform: defaultOf(compose, "FUNDUS_PLATFORM_IMAGE"),
    proxy: defaultOf(compose, "FUNDUS_PROXY_IMAGE"),
    smtpMail: defaultOf(compose, "FUNDUS_SMTP_MAIL_IMAGE"),
  };
}

/** The default of `${NAME:-<image>}` in the Compose file. */
function defaultOf(compose: string, name: string): string {
  const image = new RegExp(`\\$\\{${name}:-([^}]+)\\}`, "u").exec(compose)?.[1];
  if (image === undefined) throw new Error(`deploy/compose.yaml has no default for ${name}.`);
  return image;
}

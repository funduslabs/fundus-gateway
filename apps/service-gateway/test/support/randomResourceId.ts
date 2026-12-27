import { randomUUID } from "node:crypto";

/** A random UUIDv7 of now, the form of the gateway's resource ids, for rows a scenario writes itself. */
export function randomResourceId(): string {
  const time = Date.now().toString(16).padStart(12, "0");
  const random = randomUUID().replaceAll("-", "");
  const variant = (8 | (Number.parseInt(random.charAt(16), 16) & 3)).toString(16);
  return `${time.slice(0, 8)}-${time.slice(8)}-7${random.slice(13, 16)}-${variant}${random.slice(17, 20)}-${random.slice(20)}`;
}

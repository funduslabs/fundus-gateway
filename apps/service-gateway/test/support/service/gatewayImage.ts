import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** The root of this checkout. */
const checkout = realpathSync(fileURLToPath(new URL("../../../../..", import.meta.url)));

/**
 * The gateway image under test, built from `apps/service-gateway/Dockerfile`
 * by `pnpm test:features` before Cucumber starts. Every checkout, also every Git
 * worktree, has a tag of its own, such as `fundus-gateway:features-1a2b3c4d`,
 * so runs of two checkouts at the same time each test their own image.
 * `test/buildImage.sh` runs this file to get the tag. `SERVICE_GATEWAY_IMAGE` names an image that is built already.
 */
export const gatewayImage =
  process.env.SERVICE_GATEWAY_IMAGE ||
  `fundus-gateway:features-${createHash("sha256").update(checkout).digest("hex").slice(0, 8)}`;

if (import.meta.main) console.log(gatewayImage);

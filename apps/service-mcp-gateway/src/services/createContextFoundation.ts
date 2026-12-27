import type { IRequestError } from "@fundusstack/server-sdk/http";
import { createLogger, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { createServiceCredentials } from "@fundusstack/platform-sdk";
import packageJson from "../../package.json" with { type: "json" };
import { loadGatewayConfig } from "../config/loadGatewayConfig.ts";
import type { IApplicationContext } from "../interfaces/IApplicationContext.ts";
import { createPlatformConnection } from "./createPlatformConnection.ts";
import { platformAccessOf } from "./platformAccessOf.ts";
import { createWayOut } from "./createWayOut.ts";

/** Name of the deployable in `/api/mcp-gateway/v1/version`, logs, traces and metrics. */
const SERVICE_NAME = "service-mcp-gateway";

/**
 * The configuration, the build, the logger, the connection to the
 * platform, the gateway's service account credentials and the way out.
 *
 * @returns The parts, or the first error of the configuration or of a part.
 */
export function createContextFoundation(): IResult<
  Pick<IApplicationContext, "config" | "build" | "logger" | "platform" | "serviceCredentials" | "wayOut">,
  IError | IRequestError
> {
  const loaded = loadGatewayConfig();
  if (!loaded.isOk) return loaded;
  const config = loaded.value;
  const build = { name: SERVICE_NAME, version: packageJson.version, apiVersions: ["v1"] };
  const logger = createLogger({
    level: config.logLevel,
    service: { name: build.name, version: build.version },
  });
  const platform = createPlatformConnection(config, logger);
  if (!platform.isOk) return platform;
  const serviceCredentials = createServiceCredentials({
    ...platformAccessOf(platform.value),
    serviceSlug: SLUG,
    authentication: { clientSecret: config.platform.clientSecret },
  });
  const wayOut = createWayOut({ config, serviceCredentials, logger });
  if (!wayOut.isOk) return wayOut;
  return ok({ config, build, logger, platform: platform.value, serviceCredentials, wayOut: wayOut.value });
}

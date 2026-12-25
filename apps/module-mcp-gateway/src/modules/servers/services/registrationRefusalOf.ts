import { errorPointerOf } from "../../../services/errorPointerOf.ts";
import { isKeyOf } from "../../../services/isKeyOf.ts";
import { apiErrorOf } from "@fundusstack/mcp-gateway-sdk/react";
import type { IRegistrationRefusal } from "../interfaces/IRegistrationRefusal.ts";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/** The pointer of a refused template variable, followed by the variable's name. */
const VARIABLE_POINTER = "/data/attributes/template/variables/";

/** The pointer of a refused MCP URL. */
const URL_POINTER = "/data/attributes/url";

/** The message of each refusal code, in `pages.servers.registration`, and the field it concerns. */
const CODE_REFUSALS = {
  server_prefix_taken: { key: "errorPrefixTaken", field: "prefix" },
  server_url_refused: { key: "errorUrlRefused", field: "url" },
  discovery_failed: { key: "errorDiscoveryFailed", field: "url" },
  upstream_unauthorized: { key: "errorUpstreamUnauthorized" },
  tool_schema_too_large: { key: "errorToolSchemaTooLarge" },
  gateway_not_provisioned: { key: "errorNotProvisioned" },
  feature_off_in_demo: { key: "errorOffInDemo" },
  demo_mode_unknown: { key: "errorDemoModeUnknown" },
} as const satisfies Readonly<Record<string, IRegistrationRefusal>>;

/**
 * The message of a refusal without a known code, by its status.
 * @param status The status of the refusal.
 * @param pointer The pointer of the field the refusal names, `""` for none.
 * @returns The message's key and the field.
 */
function statusRefusalOf(status: number, pointer: string): IRegistrationRefusal {
  if (status === 400 && pointer.startsWith(VARIABLE_POINTER))
    return { key: `${REGISTER}.errorVariable`, field: `variable:${pointer.split("/").at(-1)}` };
  if (status === 400 && pointer === URL_POINTER) return { key: `${REGISTER}.errorUrlInvalid`, field: "url" };
  if (status === 400) return { key: `${REGISTER}.errorInvalid` };
  if (status === 403 || status === 404) return { key: `${REGISTER}.errorForbidden` };
  return { key: `${REGISTER}.errorUnknown` };
}

/**
 * The message of a refused registration, naming the next step, and the field it concerns.
 * @param error The error of the registration.
 * @returns The message's key and the field.
 */
export function registrationRefusalOf(error: unknown): IRegistrationRefusal {
  const refusal = apiErrorOf(error);
  if (refusal === undefined) return { key: `${REGISTER}.errorUnknown` };
  if (isKeyOf(CODE_REFUSALS, refusal.code)) {
    const known: IRegistrationRefusal = CODE_REFUSALS[refusal.code];
    return { ...known, key: `${REGISTER}.${known.key}` };
  }
  return statusRefusalOf(refusal.status, errorPointerOf(error));
}

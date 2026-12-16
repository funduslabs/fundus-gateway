import { errorPointerOf } from "../../../services/errorPointerOf.ts";
import { isFundusError } from "../../../services/isFundusError.ts";
import type { RegistrationRefusal } from "../interfaces/RegistrationRefusal.ts";

/** Texts of `pages.servers.registration`. */
const REGISTER = "pages.servers.registration";

/**
 * The message of a refused registration, naming the next step, and the field it concerns.
 * @param error The error of the registration.
 * @returns The message's key and the field.
 */
export function registrationRefusalOf(error: unknown): RegistrationRefusal {
  if (!isFundusError(error)) return { key: `${REGISTER}.errorUnknown` };
  const pointer = errorPointerOf(error);
  switch (error.code) {
    case "server_prefix_taken":
      return { key: `${REGISTER}.errorPrefixTaken`, field: "prefix" };
    case "server_url_refused":
      return { key: `${REGISTER}.errorUrlRefused`, field: "url" };
    case "discovery_failed":
      return { key: `${REGISTER}.errorDiscoveryFailed`, field: "url" };
    case "upstream_unauthorized":
      return { key: `${REGISTER}.errorUpstreamUnauthorized` };
    case "tool_schema_too_large":
      return { key: `${REGISTER}.errorToolSchemaTooLarge` };
    case "gateway_not_provisioned":
      return { key: `${REGISTER}.errorNotProvisioned` };
    default:
  }
  if (error.status === 400 && pointer.startsWith("/data/attributes/template/variables/"))
    return { key: `${REGISTER}.errorVariable`, field: `variable:${pointer.split("/").at(-1)}` };
  if (error.status === 400) return { key: `${REGISTER}.errorInvalid` };
  if (error.status === 403 || error.status === 404) return { key: `${REGISTER}.errorForbidden` };
  return { key: `${REGISTER}.errorUnknown` };
}

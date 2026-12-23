import type { ICallerPrincipal } from "../interfaces/ICallerPrincipal.ts";
import type { IServerRow } from "../interfaces/IServerRow.ts";

/**
 * Who a server is from, for the rule that nobody approves their own: the
 * principal that set its current URL, so the one who registered it until
 * another changes the URL. The URL decides which system agents reach and
 * which tools it lists, also later ones. Whoever only configures the
 * credential or connects their account is no author, so two people are
 * enough to register and approve a server.
 *
 * @param server - The server's row.
 * @returns The author by type and ID.
 */
export function serverAuthorOf(server: IServerRow): ICallerPrincipal {
  const { urlSetByType, urlSetById } = server;
  const [type, id] =
    urlSetByType === null || urlSetById === null
      ? [server.registeredByType, server.registeredById]
      : [urlSetByType, urlSetById];
  return { type: type === "service_account" ? "service_account" : "user", id };
}

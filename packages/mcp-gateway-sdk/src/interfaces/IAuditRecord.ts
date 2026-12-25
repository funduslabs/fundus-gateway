import type { components } from "../generated/v1.ts";

/**
 * An audit record (`audit-records`): its id and attributes, flat, with the
 * explanation of its decision and the ids of its virtual server, server,
 * tool and prompt, `null` when the record has none. A person is named by
 * their pseudonym only, the MCP client by its label (`Client 2`, `Console`).
 */
export type IAuditRecord = { readonly id: string } & Readonly<
  components["schemas"]["AuditRecordsAttributes"]
> & {
    /** The virtual server of the call. */
    readonly virtualServerId: string;
    /** The server of the item; `null` when the call ended before it was known. */
    readonly serverId: string | null;
    /** The tool called; `null` for other items. */
    readonly toolId: string | null;
    /** The prompt retrieved; `null` for other items. */
    readonly promptId: string | null;
  };

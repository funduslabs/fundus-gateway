import { z } from "zod";
import { metaKeys } from "../constants/mcpConstants.ts";

/**
 * The `_meta` of a request that MCP 2026-07-28 requires: its protocol
 * version and the client's capabilities, with the optional client info.
 * Other keys (a progress token) are kept.
 */
export const requestMetaSchema = z.looseObject({
  [metaKeys.protocolVersion]: z.string(),
  [metaKeys.clientCapabilities]: z.record(z.string(), z.unknown()),
  [metaKeys.clientInfo]: z.record(z.string(), z.unknown()).optional(),
});

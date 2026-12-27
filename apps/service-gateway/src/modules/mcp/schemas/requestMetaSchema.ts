import { z } from "zod";
import { META_KEYS } from "../constants/META_KEYS.ts";

/**
 * The `_meta` of a request that MCP 2026-07-28 requires: its protocol
 * version and the client's capabilities, with the optional client info.
 * Other keys (a progress token) are kept.
 */
export const requestMetaSchema = z.looseObject({
  [META_KEYS.protocolVersion]: z.string(),
  [META_KEYS.clientCapabilities]: z.record(z.string(), z.unknown()),
  [META_KEYS.clientInfo]: z.record(z.string(), z.unknown()).optional(),
});

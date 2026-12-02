import { z } from "zod";

/**
 * Headers the gateway generates or that steer the connection; a credential
 * may not replace them (ADR 0002 §6.2). `Authorization` may be named, for a
 * value sent as it is (`token …`, `Basic …`).
 */
const RESERVED = new Set([
  // No header, and a property of every object the headers are collected in.
  "__proto__",
  "accept",
  "accept-encoding",
  "connection",
  "content-encoding",
  "content-length",
  "content-type",
  "cookie",
  "expect",
  "host",
  "keep-alive",
  "last-event-id",
  "te",
  "traceparent",
  "tracestate",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/** The header a credential is sent in: an HTTP token, neither reserved nor `Mcp-*` or `Proxy-*`. */
export const credentialHeaderNameSchema = z
  .string()
  .max(64)
  .regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u, "Must be an HTTP header name.")
  .refine((name) => {
    const key = name.toLowerCase();
    return !RESERVED.has(key) && !key.startsWith("mcp-") && !key.startsWith("proxy-");
  }, "Must not be a header the gateway sets itself, Mcp-* or Proxy-*.");

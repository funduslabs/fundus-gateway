import type { z } from "zod";
import type { upstreamToolSchema } from "../schemas/upstreamToolSchema.ts";

/** A tool definition as the upstream server lists it, every field kept (for the pinned hash, ADR 0002 §4.2). */
export type UpstreamTool = z.output<typeof upstreamToolSchema>;

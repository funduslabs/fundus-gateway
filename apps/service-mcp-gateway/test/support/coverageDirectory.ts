import { join } from "node:path";
import { appDirectory } from "./appDirectory.ts";

/**
 * `apps/service-mcp-gateway/coverage/` (git-ignored, emptied by
 * `pnpm test:features`): the run's OpenAPI document and recorded calls,
 * which `@funduslabs/testing` reads, and the V8 coverage of the service
 * processes (`v8/`) with its report.
 */
export const coverageDirectory = join(appDirectory, "coverage");

import { join } from "node:path";
import { appDirectory } from "./appDirectory.ts";

/**
 * `apps/service-mcp-gateway/coverage/` (git-ignored, emptied by
 * `pnpm test:features`): the run's OpenAPI document and recorded calls,
 * which `@fundusstack/testing-sdk` reads, and the contract records.
 */
export const coverageDirectory = join(appDirectory, "coverage");

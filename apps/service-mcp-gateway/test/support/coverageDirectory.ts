import { join } from "node:path";
import { appDirectory } from "./appDirectory.ts";

/**
 * `apps/service-mcp-gateway/coverage/` (git-ignored): the recorded API calls
 * (`api/`), the V8 coverage of the service processes (`v8/`) and the reports.
 */
export const coverageDirectory = join(appDirectory, "coverage");

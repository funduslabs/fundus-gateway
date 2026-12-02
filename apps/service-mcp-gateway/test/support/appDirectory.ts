import { fileURLToPath } from "node:url";

/**
 * Absolute path of `apps/service-mcp-gateway`, the working directory of the
 * service process and the root of `coverage/`.
 */
export const appDirectory = fileURLToPath(new URL("../../", import.meta.url));

import { fileURLToPath } from "node:url";

/**
 * Absolute path of `apps/service-gateway`, the root of `coverage/`.
 */
export const appDirectory = fileURLToPath(new URL("../../", import.meta.url));

import { usePlatform } from "@fundusstack/module-sdk";
import type { ConsoleArea } from "../constants/consoleAreas.ts";

/**
 * Builds absolute paths of the console for router links: the host mounts
 * the module below `/<slug>`, so `path(consoleAreas.virtualServers, id)`
 * is `/mcp-gateway/virtual-servers/<id>`. Each segment is encoded.
 */
export function useConsolePath(): (area: ConsoleArea, ...segments: readonly string[]) => string {
  const { module } = usePlatform();
  return (area, ...segments) =>
    [`/${module.slug}${area.path === "/" ? "" : area.path}`, ...segments.map(encodeURIComponent)].join("/");
}

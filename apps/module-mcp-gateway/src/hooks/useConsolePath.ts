import { usePlatform } from "@fundusstack/module-sdk";
import type { IConsoleArea } from "../interfaces/IConsoleArea.ts";

/**
 * Builds absolute paths of the console for router links: the host mounts
 * the module below `/<slug>`, so `path(consoleAreas.virtualServers, id)`
 * is `/mcp-gateway/virtual-servers/<id>`. Each segment is encoded.
 * @returns A function that builds the path of an area and segments below it.
 */
export function useConsolePath(): (area: IConsoleArea, ...segments: readonly string[]) => string {
  const { module } = usePlatform();
  return (area, ...segments) =>
    [`/${module.slug}${area.path === "/" ? "" : area.path}`, ...segments.map(encodeURIComponent)].join("/");
}

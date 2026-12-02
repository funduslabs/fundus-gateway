import { usePlatform } from "@funduslabs/module-sdk";
import type { ConsoleArea } from "./consoleAreas.ts";

/**
 * Builds absolute paths of the console for router links: the host mounts
 * the module below `/<slug>`, so `path(consoleAreas.virtualServers, id)`
 * is `/mcp-gateway/virtual-servers/<id>`. Each segment is encoded.
 */
export function useConsolePath(): (area: ConsoleArea, ...segments: readonly string[]) => string {
  const { product } = usePlatform();
  return (area, ...segments) =>
    [`/${product.slug}${area.path === "/" ? "" : area.path}`, ...segments.map(encodeURIComponent)].join("/");
}

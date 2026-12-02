import { readFileSync } from "node:fs";

/**
 * Prints where a V8 CPU profile (`--cpu-prof`, `BENCH_PROFILE=1`) spent its
 * busy time: self time per function and per area (a package of `node_modules`,
 * a module of the service, or Node itself).
 *
 *     node src/profile.ts results/<time>/profiles/<file>.cpuprofile
 */

interface ProfileNode {
  id: number;
  callFrame: { functionName: string; url: string; lineNumber: number };
  children?: number[];
}

interface Profile {
  nodes: ProfileNode[];
  samples: number[];
  timeDeltas: number[];
}

const profile = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as Profile;
const byId = new Map(profile.nodes.map((node) => [node.id, node]));
const self = new Map<number, number>();
profile.samples.forEach((id, index) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[index] ?? 0)));
// Shares are of the busy time: everything but `(idle)`.
const idleIds = new Set(
  profile.nodes.filter((node) => node.callFrame.functionName === "(idle)").map((node) => node.id),
);
const total = [...self].filter(([id]) => !idleIds.has(id)).reduce((sum, [, time]) => sum + time, 0);

/** The area of a script URL: `node_modules` package, service module, or Node. */
function areaOf(url: string, name: string): string {
  if (url === "")
    return name === "(garbage collector)" || name === "(idle)" || name === "(program)" ? name : "(native)";
  const pkg = /node_modules\/((?:@[^/]+\/)?[^/]+)/u.exec(url);
  if (pkg !== null) return pkg[1]!;
  if (url.startsWith("node:")) return url.split("/").slice(0, 3).join("/");
  const service = /\.output\/server\/(.+)$/u.exec(url);
  if (service !== null) return `service:${service[1]}`;
  return url;
}

const functions = new Map<string, number>();
const areas = new Map<string, number>();
for (const [id, time] of self) {
  if (idleIds.has(id)) continue;
  const frame = byId.get(id)!.callFrame;
  const area = areaOf(frame.url, frame.functionName);
  const fn = `${frame.functionName || "(anonymous)"} ${area}:${frame.lineNumber + 1}`;
  functions.set(fn, (functions.get(fn) ?? 0) + time);
  areas.set(area, (areas.get(area) ?? 0) + time);
}

function top(map: Map<string, number>, count: number): void {
  for (const [name, time] of [...map].toSorted((a, b) => b[1] - a[1]).slice(0, count)) {
    console.log(`${((time / total) * 100).toFixed(1).padStart(5)} %  ${name}`);
  }
}

console.log(`busy ${(total / 1e6).toFixed(1)} s (shares below are of the busy time)\n\nby area`);
top(areas, 20);
console.log("\nby function");
top(functions, 30);

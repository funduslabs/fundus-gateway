import { fixtureServers } from "./fixtureServers.ts";
import { gatewayFixtures } from "./gatewayFixtures.ts";

/** The names and descriptions of the directory's people, teams and agents. */
const directoryValues = gatewayFixtures.directory.flatMap(({ attributes }) =>
  Object.entries(attributes).flatMap(([name, value]) =>
    ["displayName", "email", "name", "description"].includes(name) && typeof value === "string"
      ? [value]
      : [],
  ),
);

/** A name of the fixtures that is a word of the console's own texts, too: "Support". */
const OWN_WORDS = new Set(["Support"]);

/**
 * Values the fake gateway answers that no recording of the screen may leave
 * readable: names of servers, tools, virtual servers, people, teams and
 * agents, their descriptions and addresses, and the reasons people wrote.
 * They come from the fixtures, so a new fixture is checked, too.
 */
export const apiValues: readonly string[] = [
  ...directoryValues,
  ...Object.values(fixtureServers).flatMap(({ name, url, statusReason }) => [name, url, statusReason ?? ""]),
  ...gatewayFixtures.tools.flatMap(({ name, exposedName, description }) => [
    name,
    exposedName,
    description ?? "",
  ]),
  ...gatewayFixtures.virtualServers.flatMap(({ name, slug, description }) => [name, slug, description]),
  ...gatewayFixtures.killSwitches.flatMap(({ reason, releaseReason }) => [reason, releaseReason ?? ""]),
].filter((value) => value !== "" && !OWN_WORDS.has(value));

import type { DirectoryEntry } from "../interfaces/DirectoryEntry.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { fixtureCreatedAt as createdAt } from "./fixtureCreatedAt.ts";

/** A user of the directory. */
function user(number: number, displayName: string, email: string): DirectoryEntry {
  return {
    type: "users",
    id: fixtureId("usr", number),
    attributes: { displayName, email, status: "active", createdAt, updatedAt: createdAt },
  };
}

/** The people, teams and agents of the organisation. */
export const fixtureDirectory: DirectoryEntry[] = [
  user(1, "Ada Admin", "ada@example.com"),
  user(2, "Ben Builder", "ben@example.com"),
  user(7, "Chris Requester", "chris@example.com"),
  {
    type: "teams",
    id: fixtureId("tea", 1),
    attributes: { name: "Platform team", description: "Runs the gateway." },
  },
  {
    type: "teams",
    id: fixtureId("tea", 2),
    attributes: { name: "Support", description: "First-level support." },
  },
  {
    type: "service-accounts",
    id: fixtureId("sac", 1),
    attributes: { name: "Release bot", description: "Ships releases.", status: "active" },
  },
];

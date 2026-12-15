/**
 * A dependency a second gateway container is configured not to reach, to
 * prove what the gateway answers while it is down.
 */
export type UnreachableDependency = "platform" | "database" | "valkey";

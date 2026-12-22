import type { IApplicationContext } from "./IApplicationContext.ts";

/** What the relay of secret events needs: the Valkey connection, the secret client that follows the events, the logger. */
export type ISecretEventRelayContext = Pick<IApplicationContext, "valkey" | "secretResolver" | "logger">;

import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/** A server whose credential configuration is saved together with the bindings of its secrets. */
export interface ISaveServerSecretsArgs<TValue> {
  /** The server's row as it was read before. */
  readonly current: IServerRow;
  /** The secret the server will reference; `null` for none. */
  readonly reference: string | null;
  /** The JSON pointer to the reference in the request. */
  readonly pointer: string;
  /** Checks and writes the configuration; it runs once the secret is bound to the server. */
  readonly save: () => Promise<IResult<TValue, IRequestError>>;
}

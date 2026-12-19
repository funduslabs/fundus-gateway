import { AsyncLocalStorage } from "node:async_hooks";

/** The tenant origin of the request whose JWT is being verified. */
export const requestOrigin = new AsyncLocalStorage<string | undefined>();

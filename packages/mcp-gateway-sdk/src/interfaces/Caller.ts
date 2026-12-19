import type { operations } from "../generated/v1.ts";

/** The attributes of a `callers` resource, as the contract describes them. */
type CallerAttributes =
  operations["getMe"]["responses"][200]["content"]["application/vnd.api+json"]["data"]["attributes"];

/**
 * The caller as the gateway sees it (`callers`): the principal's id (a user
 * or a service account), its tenant and the application acting for it.
 */
export type Caller = { readonly id: string } & Readonly<CallerAttributes>;

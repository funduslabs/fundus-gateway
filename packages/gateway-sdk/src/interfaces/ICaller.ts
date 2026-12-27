import type { operations } from "../generated/v1.ts";

/**
 * The caller as the gateway sees it (`callers`): the principal's id (a user
 * or a service account), its tenant and the application acting for it, with
 * the attributes as the contract describes them.
 */
export type ICaller = { readonly id: string } & Readonly<
  operations["getMe"]["responses"][200]["content"]["application/vnd.api+json"]["data"]["attributes"]
>;

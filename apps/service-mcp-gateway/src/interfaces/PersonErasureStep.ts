import type { IResult } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ApplicationContext } from "./ApplicationContext.ts";
import type { ErasedPerson } from "./ErasedPerson.ts";
import type { PersonErasureOutcome } from "./PersonErasureOutcome.ts";
import type { TenantTransaction } from "./TenantTransaction.ts";

/**
 * A module's step of the erasure of a person (`user.deleted`). Every step
 * runs in the one transaction of the erasure, in the order of
 * `lifecycleOrder`, each with its events.
 */
export type PersonErasureStep = (
  context: ApplicationContext,
  transaction: TenantTransaction,
  person: ErasedPerson,
) => Promise<IResult<PersonErasureOutcome, RequestError>>;

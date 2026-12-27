import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IApplicationContext } from "./IApplicationContext.ts";
import type { IErasedPerson } from "./IErasedPerson.ts";
import type { IPersonErasureOutcome } from "./IPersonErasureOutcome.ts";
import type { ITenantTransaction } from "./ITenantTransaction.ts";

/**
 * A module's step of the erasure of a person (`user.deleted`). Every step
 * runs in the one transaction of the erasure, in the order of
 * `lifecycleOrder`, each with its events.
 */
export interface IPersonErasureStep {
  (
    context: IApplicationContext,
    transaction: ITenantTransaction,
    person: IErasedPerson,
  ): Promise<IResult<IPersonErasureOutcome, IRequestError>>;
}

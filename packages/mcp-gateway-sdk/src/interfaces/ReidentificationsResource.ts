import type { IResult } from "@fundusstack/core";
import type { ApiError, ListOperations, RequestOptions, SortedListInput } from "@fundusstack/api-client";
import type { CreateReidentificationOptions } from "./CreateReidentificationOptions.ts";
import type { Reidentification } from "./Reidentification.ts";
import type { ReidentificationDecisionOptions } from "./ReidentificationDecisionOptions.ts";
import type { ReidentificationFilter } from "./ReidentificationFilter.ts";
import type { ReidentificationRequest } from "./ReidentificationRequest.ts";
import type { RevealedReidentification } from "./RevealedReidentification.ts";

/**
 * The tenant's four-eyes re-identifications of pseudonyms in the audit log,
 * `/v1/reidentifications`: every step needs a person with
 * `mcp-gateway.reidentify_audit` and `mcp-gateway.read_audit`. `list` and
 * `page` take `{ filter?, sort?, pageSize? }`; sort field `createdAt`,
 * newest first by default.
 */
export interface ReidentificationsResource extends ListOperations<
  SortedListInput<ReidentificationFilter>,
  Reidentification
> {
  /**
   * `POST /v1/reidentifications`: asks who is behind the pseudonym of the
   * cited records. With an `idempotencyKey`, a retry after a lost answer
   * replays it; without one it is `409` `reidentification_open` while the
   * request waits for its decision, and the request is in the list.
   */
  readonly create: (
    request: ReidentificationRequest,
    options?: CreateReidentificationOptions,
  ) => Promise<IResult<Reidentification, ApiError>>;
  /** `GET /v1/reidentifications/{id}`: one request, without the identity; `404` when it is missing or not readable. */
  readonly get: (id: string, options?: RequestOptions) => Promise<IResult<Reidentification, ApiError>>;
  /** `POST /v1/reidentifications/{id}/approve`: approves it as the second person, with a comment. */
  readonly approve: (
    id: string,
    options: ReidentificationDecisionOptions,
  ) => Promise<IResult<Reidentification, ApiError>>;
  /** `POST /v1/reidentifications/{id}/reject`: rejects it as the second person, with a comment. */
  readonly reject: (
    id: string,
    options: ReidentificationDecisionOptions,
  ) => Promise<IResult<Reidentification, ApiError>>;
  /** `POST /v1/reidentifications/{id}/reveal`: the requester sees the identity, once; `409` after that. */
  readonly reveal: (
    id: string,
    options?: RequestOptions,
  ) => Promise<IResult<RevealedReidentification, ApiError>>;
}

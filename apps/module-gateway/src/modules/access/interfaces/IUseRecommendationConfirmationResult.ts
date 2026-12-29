import type { IUsageFlow } from "@fundusstack/module-sdk";
import type { IRecommendedPermission, IVersionedServer } from "@fundusstack/gateway-sdk";
import type { UseMutationResult } from "@tanstack/react-query";
import type { IConfirmedRecommendation } from "./IConfirmedRecommendation.ts";
import type { IRecommendationApplication } from "./IRecommendationApplication.ts";

/** What a recommendation dialog was opened for, what it shows, the request, and how to open or close it. */
export interface IUseRecommendationConfirmationResult {
  /** The recommendation the open dialog was opened for, or `undefined` while it is closed. */
  readonly confirming: IConfirmedRecommendation | undefined;
  /** The recommendation shown: the one the dialog was opened for while it is open, else the one read last. */
  readonly shown: IRecommendedPermission;
  /** The description of the shown recommendation in the person's language. */
  readonly description: string;
  /** The request that applies the recommendation. */
  readonly apply: UseMutationResult<IVersionedServer, Error, IRecommendationApplication>;
  /** Opens the dialog for the recommendation read last, or closes it; a closed dialog after a failure refetches access. */
  readonly setIsOpen: (isOpen: boolean) => void;
  /** Reports how the flow ends. */
  readonly flow: IUsageFlow;
}

import type { IRecommendedPermission } from "@fundusstack/mcp-gateway-sdk";
import type { FormEvent } from "react";
import type { useApplyRecommendedPermissions } from "../hooks/useApplyRecommendedPermissions.ts";
import type { IGranteeChoice } from "./IGranteeChoice.ts";

/** The state of the dialog that applies a recommendation: what it shows, who is chosen, and the request. */
export interface IRecommendationDialog extends IGranteeChoice {
  /** The recommendation shown: the one the dialog was opened for while it is open. */
  readonly shown: IRecommendedPermission;
  /** The description of the shown recommendation in the person's language. */
  readonly description: string;
  /** Whether the dialog is open. */
  readonly isOpen: boolean;
  /** Opens or closes the dialog, emptying it; not while the request runs. */
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Closes the dialog. */
  readonly cancel: () => void;
  /** The request that applies the recommendation. */
  readonly apply: ReturnType<typeof useApplyRecommendedPermissions>;
  /** Applies the recommendation, once a team or user is chosen. */
  readonly submit: (event: FormEvent) => void;
}

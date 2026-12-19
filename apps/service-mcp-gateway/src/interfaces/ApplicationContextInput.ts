import type { LifecycleOperations } from "./LifecycleOperations.ts";
import type { OverviewReads } from "./OverviewReads.ts";
import type { ZedTokenStores } from "./ZedTokenStores.ts";

/** What the Nitro plugin, which combines the modules, passes to `createApplicationContext`. */
export interface ApplicationContextInput {
  /** The modules' ZedToken stores by SpiceDB object type. */
  readonly zedTokenStores: ZedTokenStores;
  /** What the lifecycle module runs of the other modules. */
  readonly lifecycle: LifecycleOperations;
  /** What the overview module reads of the other modules. */
  readonly overview: OverviewReads;
}

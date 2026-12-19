import type { ILifecycleOperations } from "./ILifecycleOperations.ts";
import type { IOverviewReads } from "./IOverviewReads.ts";
import type { IZedTokenStores } from "./IZedTokenStores.ts";

/** What the Nitro plugin, which combines the modules, passes to `createApplicationContext`. */
export interface ICreateApplicationContextArgs {
  /** The modules' ZedToken stores by SpiceDB object type. */
  readonly zedTokenStores: IZedTokenStores;
  /** What the lifecycle module runs of the other modules. */
  readonly lifecycle: ILifecycleOperations;
  /** What the overview module reads of the other modules. */
  readonly overview: IOverviewReads;
}

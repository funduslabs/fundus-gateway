import type { PARAM_HEADER_TYPES } from "../constants/PARAM_HEADER_TYPES.ts";

/** One `x-mcp-header` annotation: the header name and the chain of `properties` keys to its argument. */
export interface IParamHeaderAnnotation {
  /** The header name without its `Mcp-Param-` prefix, as the annotation spells it. */
  readonly name: string;
  /** The `properties` keys from the schema's root to the annotated argument. */
  readonly path: readonly string[];
  /** The JSON Schema type the annotated argument declares, which decides how its header text is written. */
  readonly type: (typeof PARAM_HEADER_TYPES)[number];
}

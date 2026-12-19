import { z } from "zod";

/** `data` of `platform.product.enabled` and `platform.product.disabled`: the product's slug. */
export const productEventDataSchema = z.looseObject({ productId: z.string() });

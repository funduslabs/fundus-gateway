import { z } from "zod";

/** A count. */
export const countSchema = z.int().nonnegative();

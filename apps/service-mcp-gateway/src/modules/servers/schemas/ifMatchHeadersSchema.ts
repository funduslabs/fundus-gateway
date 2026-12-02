import { z } from "zod";

/** Headers of `updateServer` and `removeServer`: the strong `ETag` the change is based on (`428` without it). */
export const ifMatchHeadersSchema = z.object({ "if-match": z.string().min(1) });

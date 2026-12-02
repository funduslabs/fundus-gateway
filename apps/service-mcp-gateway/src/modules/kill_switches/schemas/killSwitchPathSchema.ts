import { z } from "zod";
import { killSwitchIdSchema } from "./killSwitchIdSchema.ts";

/** Path parameters of the operations on one kill switch (`/v1/kill-switches/{id}`); a malformed id is a `404`. */
export const killSwitchPathSchema = z.object({ id: killSwitchIdSchema });

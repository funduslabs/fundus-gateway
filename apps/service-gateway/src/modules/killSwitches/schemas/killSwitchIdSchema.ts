import { z } from "zod";

/** A kill switch id, UUIDv7. */
export const killSwitchIdSchema = z.uuidv7("Must be a kill switch id.");

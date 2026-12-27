import { z } from "zod";

/** A timestamp of the API. */
export const timestampSchema = z.iso.datetime({ offset: true });

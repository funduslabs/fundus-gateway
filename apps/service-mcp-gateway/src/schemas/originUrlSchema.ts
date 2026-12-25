import { z } from "zod";

/** zod schema of a setting that is an `https` or `http` address with a host and an optional port, and nothing else. */
export const originUrlSchema = z.url().refine(
  (value) => {
    const url = URL.parse(value);
    return url !== null && /^https?:$/u.test(url.protocol) && url.href === `${url.origin}/`;
  },
  { message: "Must be an https:// or http:// address without a path." },
);

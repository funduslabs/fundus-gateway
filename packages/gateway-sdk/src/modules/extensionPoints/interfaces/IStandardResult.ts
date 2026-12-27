import type { IStandardSchema } from "@fundusstack/module-sdk";

/** The result of a Standard Schema's `validate`, awaited: the value of type `TOutput`, or the issues. */
export type IStandardResult<TOutput> = Awaited<
  ReturnType<IStandardSchema<unknown, TOutput>["~standard"]["validate"]>
>;

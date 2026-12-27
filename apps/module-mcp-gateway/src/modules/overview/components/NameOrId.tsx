import { Code } from "@fundusstack/module-sdk/components";
import type { INameOrIdProps } from "../interfaces/INameOrIdProps.ts";
import type { ReactElement } from "react";

/**
 * A name of the overview, or the id where the caller may not read the named resource or it was removed.
 * @param props The name and the id.
 * @returns The name, or the id as code.
 */
export function NameOrId({ name, id }: INameOrIdProps): ReactElement {
  return name === null ? <Code>{id}</Code> : <>{name}</>;
}

import type { IDefinitionChange } from "../interfaces/IDefinitionChange.ts";

/**
 * Whether a definition change has its hash exactly unless the definition was removed.
 *
 * @param data - The change and the hash of a changed definition.
 * @returns `true` when the hash is present for an added or changed definition and absent for a removed one.
 */
export function hashMatchesChange(data: IDefinitionChange): boolean {
  return (data.change === "removed") === (data.definitionHash === undefined);
}

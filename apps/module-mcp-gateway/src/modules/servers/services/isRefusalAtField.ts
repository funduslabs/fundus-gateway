import type { ITemplate } from "@fundusstack/mcp-gateway-sdk";
import type { IRegistrationRefusal } from "../interfaces/IRegistrationRefusal.ts";

/**
 * Whether a refusal stands at a field the form shows, there; any other stands above the buttons.
 * @param refusal The refusal, if the registration was refused.
 * @param template The template the form registers from, if any.
 * @returns Whether the form shows the refusal at its field.
 */
export function isRefusalAtField(
  refusal: IRegistrationRefusal | undefined,
  template: ITemplate | undefined,
): boolean {
  return (
    refusal?.field === "prefix" ||
    (refusal?.field === "url" && template === undefined) ||
    (refusal?.field?.startsWith("variable:") === true &&
      template?.url.variables.some((variable) => refusal.field === `variable:${variable.name}`) === true)
  );
}

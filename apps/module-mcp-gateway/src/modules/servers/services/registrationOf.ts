import type { IServerRegistration, ITemplate } from "@fundusstack/mcp-gateway-sdk";
import { PREFIX } from "../constants/PREFIX.ts";
import { TEAM_ID } from "../constants/TEAM_ID.ts";
import type { IRegistrationForm } from "../interfaces/IRegistrationForm.ts";
import { isMcpUrl } from "./isMcpUrl.ts";

/**
 * The registration the form's values send, from a template or given directly.
 * @param form The values of the form.
 * @param template The template to register from; without it the server is given directly.
 * @param principalId The id of the session's user, who owns the server unless a team does.
 * @returns The registration, or `undefined` while a value is missing or invalid.
 */
export function registrationOf(
  form: IRegistrationForm,
  template: ITemplate | undefined,
  principalId: string,
): IServerRegistration | undefined {
  const { name, url, prefix, ownerType, teamId, variables, description, credentialMode } = form;
  const owner =
    ownerType === "me"
      ? ({ type: "user", id: principalId } as const)
      : ({ type: "team", id: teamId.trim() } as const);
  const valid =
    name.trim() !== "" &&
    PREFIX.test(prefix) &&
    (ownerType === "me" || TEAM_ID.test(teamId.trim())) &&
    (template === undefined
      ? isMcpUrl(url)
      : template.url.variables.every((variable) => (variables[variable.name] ?? "").trim() !== ""));
  if (!valid) return undefined;
  if (template === undefined) {
    return {
      name: name.trim(),
      url: url.trim(),
      prefix,
      owner,
      credentialMode,
      ...(description.trim() === "" ? {} : { description: description.trim() }),
    };
  }
  const values = template.url.variables.map((variable) => [
    variable.name,
    (variables[variable.name] ?? "").trim(),
  ]);
  return {
    name: name.trim(),
    prefix,
    owner,
    template: { id: template.id, variables: Object.fromEntries(values) },
  };
}

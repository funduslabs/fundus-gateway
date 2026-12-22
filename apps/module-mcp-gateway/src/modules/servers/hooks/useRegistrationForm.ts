import type { ICredentialMode, ITemplate } from "@fundusstack/mcp-gateway-sdk";
import { useState } from "react";
import type { IRegistrationForm } from "../interfaces/IRegistrationForm.ts";

/**
 * The values of the registration form; a template proposes the name and the prefix.
 * @param template The template to register from; without it the server is given directly.
 * @returns The values and their setters.
 */
export function useRegistrationForm(template: ITemplate | undefined): IRegistrationForm {
  const [name, setName] = useState(template?.name ?? "");
  const [url, setUrl] = useState("");
  const [prefix, setPrefix] = useState(template?.suggestedPrefix ?? "");
  const [isPrefixEdited, setIsPrefixEdited] = useState(template !== undefined);
  const [description, setDescription] = useState("");
  const [credentialMode, setCredentialMode] = useState<ICredentialMode["id"]>("none");
  const [ownerType, setOwnerType] = useState<"me" | "team">("me");
  const [teamId, setTeamId] = useState("");
  const [variables, setVariables] = useState<Readonly<Record<string, string>>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  return {
    name,
    setName,
    url,
    setUrl,
    prefix,
    setPrefix,
    isPrefixEdited,
    setIsPrefixEdited,
    description,
    setDescription,
    credentialMode,
    setCredentialMode,
    ownerType,
    setOwnerType,
    teamId,
    setTeamId,
    variables,
    setVariables,
    isSubmitted,
    setIsSubmitted,
  };
}

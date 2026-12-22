import type { ICredentialMode } from "@fundusstack/mcp-gateway-sdk";
import type { Dispatch, SetStateAction } from "react";

/** The values of the registration form, as entered, and their setters. */
export interface IRegistrationForm {
  /** The name of the server. */
  readonly name: string;
  /** Changes the name. */
  readonly setName: (name: string) => void;
  /** The MCP URL, for a server given directly. */
  readonly url: string;
  /** Changes the MCP URL. */
  readonly setUrl: (url: string) => void;
  /** The prefix of the server's tools. */
  readonly prefix: string;
  /** Changes the prefix. */
  readonly setPrefix: (prefix: string) => void;
  /** Whether the prefix was entered or proposed by the template, so the name no longer proposes it. */
  readonly isPrefixEdited: boolean;
  /** Marks the prefix as entered. */
  readonly setIsPrefixEdited: (isPrefixEdited: boolean) => void;
  /** The description, for a server given directly. */
  readonly description: string;
  /** Changes the description. */
  readonly setDescription: (description: string) => void;
  /** The credential mode, for a server given directly. */
  readonly credentialMode: ICredentialMode["id"];
  /** Changes the credential mode. */
  readonly setCredentialMode: (credentialMode: ICredentialMode["id"]) => void;
  /** Whether the session's user or a team owns the server. */
  readonly ownerType: "me" | "team";
  /** Changes who owns the server. */
  readonly setOwnerType: (ownerType: "me" | "team") => void;
  /** The id of the owning team. */
  readonly teamId: string;
  /** Changes the id of the owning team. */
  readonly setTeamId: (teamId: string) => void;
  /** The values of the template's URL variables, by name. */
  readonly variables: Readonly<Record<string, string>>;
  /** Changes the values of the template's URL variables. */
  readonly setVariables: Dispatch<SetStateAction<Readonly<Record<string, string>>>>;
  /** Whether the form was submitted once, after which its errors show. */
  readonly isSubmitted: boolean;
  /** Marks the form as submitted. */
  readonly setIsSubmitted: (isSubmitted: boolean) => void;
}

import type { z } from "zod";
import type { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";
import type { ITemplateRegistration } from "../../../interfaces/ITemplateRegistration.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";

/** A server's registration as requested, with what a template gives filled in. */
export interface IServerRegistration {
  /** The server's name. */
  readonly name: string;
  /** Its description. */
  readonly description: string;
  /** Its URL. */
  readonly url: string;
  /** The prefix of the exposed names of its tools and prompts. */
  readonly prefix: string;
  /** The owner the request names. */
  readonly owner: z.output<typeof serversCreateDocumentSchema>["data"]["attributes"]["owner"];
  /** How the server gets its credential. */
  readonly credentialMode: (typeof CREDENTIAL_MODES)[number];
  /** The template's OAuth setup; `null` without one. */
  readonly oauth: ITemplateRegistration["oauth"];
  /** The template and the version the server is registered from; undefined without one. */
  readonly template: ITemplateRegistration["template"] | undefined;
}

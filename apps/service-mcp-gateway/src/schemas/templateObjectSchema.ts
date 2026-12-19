import { z } from "zod";
import { clientRegistrations } from "../constants/clientRegistrations.ts";
import { recommendationAudiences } from "../constants/recommendationAudiences.ts";
import { templateCredentialModes } from "../constants/templateCredentialModes.ts";
import { templateTransports } from "../constants/templateTransports.ts";
import { urlVariableCharacters } from "../constants/urlVariableCharacters.ts";
import { localizedTextSchema } from "./localizedTextSchema.ts";
import { templateIdSchema } from "./templateIdSchema.ts";
import { patternCompiles } from "../services/patternCompiles.ts";

/**
 * A tenant-specific part of a template's URL, such as the site of a cloud
 * product, or of its fixed OAuth issuer, such as a directory's tenant ID.
 */
const urlVariableSchema = z.strictObject({
  /** The placeholder's name in `url.pattern` or `oauth.authorizationServer.issuer`. */
  name: z.string().regex(/^[a-z][A-Za-z0-9]{0,31}$/u, "Must be a camelCase name."),
  /** What the administrator enters. */
  label: localizedTextSchema(100),
  /** The values allowed, a regular expression matched against the whole value. */
  pattern: z.string().min(1).max(200).refine(patternCompiles, "Must be a regular expression."),
  /** A value that matches, shown as a hint. */
  example: z.string().regex(urlVariableCharacters, "Must hold only letters, digits, . and -."),
});

/** Where the authorization server of an `oauth_per_person` server is found. */
const authorizationServerSchema = z.discriminatedUnion("discovery", [
  /** Named by the server's OAuth protected resource metadata. */
  z.strictObject({ discovery: z.literal("protected_resource_metadata") }),
  /** A fixed issuer; it may hold placeholders of `url.variables`. */
  z.strictObject({ discovery: z.literal("issuer"), issuer: z.string().min(1).max(2048) }),
]);

/** The OAuth setup of a server whose credential mode is `oauth_per_person`. */
const oauthSchema = z.strictObject({
  authorizationServer: authorizationServerSchema,
  clientRegistration: z.enum(clientRegistrations),
  scopes: z.array(z.string().regex(/^[\x21\x23-\x5B\x5D-\x7E]+$/u, "Must be an OAuth scope.")).max(50),
});

/** A group of the server's tools and whom they are meant for; the administrator confirms it. */
const recommendedPermissionSchema = z.strictObject({
  /** Unique in the template, e.g. `read`. */
  id: templateIdSchema,
  audience: z.enum(recommendationAudiences),
  /** Upstream tool names. */
  tools: z.array(z.string().min(1).max(512)).min(1).max(500),
  description: localizedTextSchema(500),
});

/** The fields of a template, without the checks across them. */
export const templateObjectSchema = z.strictObject({
  id: templateIdSchema,
  /** Raised with every change of the template. */
  version: z.int().positive().max(2_147_483_647),
  vendor: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(100),
  description: localizedTextSchema(1000),
  /** The date the vendor data was last checked. */
  checkedAt: z.iso.date(),
  transport: z.enum(templateTransports),
  url: z.strictObject({
    /** The MCP endpoint with `{name}` placeholders for tenant-specific parts. */
    pattern: z.string().min(1).max(2048),
    /** The variables of a registration: the placeholders of `pattern` and of a fixed issuer. */
    variables: z.array(urlVariableSchema).max(10),
  }),
  credentialMode: z.enum(templateCredentialModes),
  oauth: oauthSchema.nullable(),
  /** The prefix a registration takes unless it names one. */
  suggestedPrefix: z.string().regex(/^[a-z][a-z0-9-]{0,19}$/u, "Must be a server prefix."),
  recommendedPermissions: z.array(recommendedPermissionSchema).max(50),
  /**
   * The catalog descriptions of the server's tools in both languages, by
   * upstream tool name; a tool without one shows its server's description. None when left out.
   */
  toolDescriptions: z
    .record(z.string().min(1).max(512), localizedTextSchema(1000))
    .refine((descriptions) => Object.keys(descriptions).length <= 500, "Must describe at most 500 tools.")
    .default({}),
});

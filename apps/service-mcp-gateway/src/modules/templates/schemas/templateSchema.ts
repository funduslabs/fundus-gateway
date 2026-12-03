import { z } from "zod";
import {
  clientRegistrations,
  recommendationAudiences,
  templateCredentialModes,
  templateTransports,
  urlVariableCharacters,
} from "../templateConstants.ts";
import { fillPattern } from "../services/fillPattern.ts";
import { isFixedIssuer } from "../services/isFixedIssuer.ts";
import { placeholdersOf } from "../services/placeholdersOf.ts";
import { localizedTextSchema } from "./localizedTextSchema.ts";
import { templateIdSchema } from "./templateIdSchema.ts";

/** Whether a pattern compiles as an anchored regular expression. */
function compiles(pattern: string): boolean {
  try {
    return new RegExp(`^(?:${pattern})$`, "u") instanceof RegExp;
  } catch {
    return false;
  }
}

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
  pattern: z.string().min(1).max(200).refine(compiles, "Must be a regular expression."),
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
  /** The prefix a registration takes unless it names one (ADR 0002 §3.2). */
  suggestedPrefix: z.string().regex(/^[a-z][a-z0-9-]{0,19}$/u, "Must be a server prefix."),
  recommendedPermissions: z.array(recommendedPermissionSchema).max(50),
  /**
   * The catalog descriptions of the server's tools in both languages, by
   * upstream tool name; a tool without one shows its server's description
   * (ADR 0014 §4). None when left out.
   */
  toolDescriptions: z
    .record(z.string().min(1).max(512), localizedTextSchema(1000))
    .refine((descriptions) => Object.keys(descriptions).length <= 500, "Must describe at most 500 tools.")
    .default({}),
});

/**
 * A catalog template (ADR 0010 §2): everything the platform team needs to
 * register a vendor's MCP server, validated when the service starts.
 */
export const templateSchema = templateObjectSchema.superRefine((template, context) => {
  const scheme = /^https?:\/\//u.exec(template.url.pattern)?.[0];
  const authority =
    scheme === undefined ? "" : (template.url.pattern.slice(scheme.length).split("/")[0] ?? "");
  if (
    scheme === undefined ||
    placeholdersOf(authority).length !== placeholdersOf(template.url.pattern).length
  ) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message:
        "Must start with a literal http:// or https:// and have placeholders only in the host and port.",
    });
  }
  const declared = template.url.variables.map((variable) => variable.name);
  const issuer =
    template.oauth?.authorizationServer.discovery === "issuer"
      ? template.oauth.authorizationServer.issuer
      : "";
  const used = [...placeholdersOf(template.url.pattern), ...placeholdersOf(issuer)];
  if (new Set(declared).size !== declared.length) {
    context.addIssue({ code: "custom", path: ["url", "variables"], message: "Names must be unique." });
  }
  if (declared.some((name) => !used.includes(name)) || used.some((name) => !declared.includes(name))) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message: "Every placeholder must be declared in url.variables and every variable used.",
    });
  }
  if (issuer !== "") {
    // A variable may stand in the issuer's host only when it stands in the server's host too.
    const authority = /^https?:\/\/([^/?#]*)/u.exec(issuer)?.[1] ?? "";
    if (placeholdersOf(authority).some((name) => !placeholdersOf(template.url.pattern).includes(name))) {
      context.addIssue({
        code: "custom",
        path: ["oauth", "authorizationServer", "issuer"],
        message: "Must have in its host only placeholders that stand in url.pattern too.",
      });
    }
    const dotSegment = template.url.variables.find(
      (variable) =>
        placeholdersOf(issuer).includes(variable.name) &&
        compiles(variable.pattern) &&
        [".", ".."].some((value) => new RegExp(`^(?:${variable.pattern})$`, "u").test(value)),
    );
    if (dotSegment !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["url", "variables", template.url.variables.indexOf(dotSegment), "pattern"],
        message: "Must not match . or .. when the variable stands in the issuer.",
      });
    }
    const filled = fillPattern(
      issuer,
      Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
    );
    if (!/^https?:\/\//u.test(issuer) || !isFixedIssuer(filled)) {
      context.addIssue({
        code: "custom",
        path: ["oauth", "authorizationServer", "issuer"],
        message:
          "Must start with a literal http:// or https:// and, filled with the examples, be a URL without user info, query, fragment or dot segments.",
      });
    }
  }
  for (const [index, variable] of template.url.variables.entries()) {
    if (compiles(variable.pattern) && !new RegExp(`^(?:${variable.pattern})$`, "u").test(variable.example)) {
      context.addIssue({
        code: "custom",
        path: ["url", "variables", index, "example"],
        message: "Must match the variable's pattern.",
      });
    }
  }
  const example = fillPattern(
    template.url.pattern,
    Object.fromEntries(template.url.variables.map((variable) => [variable.name, variable.example])),
  );
  const url = URL.canParse(example) ? new URL(example) : undefined;
  if (
    url === undefined ||
    !["https:", "http:"].includes(url.protocol) ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== "" ||
    !url.hostname.includes(".")
  ) {
    context.addIssue({
      code: "custom",
      path: ["url", "pattern"],
      message: "Filled with the examples, must be an http(s) URL without user info, query or fragment.",
    });
  }
  if ((template.credentialMode === "oauth_per_person") !== (template.oauth !== null)) {
    context.addIssue({
      code: "custom",
      path: ["oauth"],
      message: "Must be set exactly when the credential mode is oauth_per_person.",
    });
  }
  const ids = template.recommendedPermissions.map((recommendation) => recommendation.id);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: "custom", path: ["recommendedPermissions"], message: "Ids must be unique." });
  }
});

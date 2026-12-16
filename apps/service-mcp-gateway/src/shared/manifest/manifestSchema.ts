import { z } from "zod";

/*
 * A copy of the rules of `manifestSchema` of `@fundusstack/manifest` 0.5
 * (`@funduslabs/manifest` 0.4) for the members the gateway serves. Neither
 * package can be installed yet: `@funduslabs/manifest` 0.4 is younger than
 * the 3 days of 05 Dependencies § 5.6, and `@fundusstack/*` needs npm
 * credentials in every job. FUN-279 replaces this file with the package's
 * schema.
 */

/** A language tag such as `en`, `de` or `pt-BR`. */
const LANGUAGE_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/u;

/** Characters that plain text must not contain: control characters and the start of markup. */
const NOT_PLAIN_PATTERN = /[\p{Cc}<]/u;

/** Characters of a path that needs no percent-encoding. */
const PLAIN_PATH_PATTERN = /^[A-Za-z0-9\-._~!$&'()*+,;=:@/]*$/u;

/** A path of literal segments and whole `{parameter}` segments. */
const OAUTH_RESOURCE_PATTERN = /^(?:\/(?:[^/{}]*|\{[A-Za-z][A-Za-z0-9_]*\}))+$/u;

/** A `{field}` placeholder of a notification template. */
const PLACEHOLDER_PATTERN = /\{[A-Za-z][A-Za-z0-9_]*\}/gu;

/** A slot id: `<slug>.<view>.<place>`. */
const SLOT_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/u;

/** A text in at least English and German, keyed by language tag, plain and 1 to `maxLength` characters. */
function localizedTextSchema(maxLength: number) {
  const text = z
    .string()
    .max(maxLength)
    .refine((value) => value.trim() !== "", "must not be empty.")
    .refine((value) => !NOT_PLAIN_PATTERN.test(value), "must be plain text.");
  return z
    .object({ en: text, de: text })
    .catchall(text)
    .refine(
      (value) => Object.keys(value).every((language) => LANGUAGE_PATTERN.test(language)),
      "must be keyed by language tags.",
    );
}

/** Whether a path is absolute, without `//`, `.` or `..` segments, and needs no percent-encoding. */
function isPlainPath(path: string): boolean {
  return (
    PLAIN_PATH_PATTERN.test(path) &&
    path.startsWith("/") &&
    !path.includes("//") &&
    !path
      .slice(1)
      .split("/")
      .some((segment) => segment === "." || segment === "..")
  );
}

/** A name inside a namespace, such as a permission name. */
const nameSchema = z.string().regex(/^[a-z][a-z0-9_]*$/u, "must be snake_case.");

/** An absolute path below a mount point. */
const pathSchema = z.string().max(1000).refine(isPlainPath, "must be a plain absolute path.");

/** A navigation entry of the console. */
const navigationItemSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9_-]*$/u, "must be lower-case letters, digits, - and _."),
  label: localizedTextSchema(200),
  path: pathSchema,
  icon: z.string().regex(/^[a-z][a-z0-9-]*$/u, "must be an icon name."),
  permission: nameSchema.optional(),
});

/**
 * The manifest the gateway serves at `/.well-known/fundus-manifest`: the
 * members of the target format, and those of the earlier format that the
 * platform still reads until the module configuration (FUN-180) and the
 * plain event envelope (FUN-229) replace them. Unknown members are refused.
 */
export const manifestSchema = z
  .strictObject({
    slug: z
      .string()
      .regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/u, "must be a kebab-case slug.")
      .refine((slug) => slug !== "platform", "platform is reserved."),
    name: localizedTextSchema(200),
    description: localizedTextSchema(1000),
    requiredPlatformVersion: z
      .string()
      .regex(/^(?:[1-9]\d*\.x|\^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/u, "must be <major>.x or ^<major>.<minor>."),
    permissions: z.array(
      z.strictObject({
        name: nameSchema.refine((name) => name !== "use", "use is implicit."),
        title: localizedTextSchema(200),
        description: localizedTextSchema(200),
      }),
    ),
    schema: z.string(),
    notifications: z.array(
      z.strictObject({
        event: z
          .string()
          .regex(
            /^(?:[a-z][a-z0-9-]*\.[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*|[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)+)$/u,
            "must be <slug>.<resource>.<event>.",
          ),
        title: localizedTextSchema(200),
        body: localizedTextSchema(1000),
      }),
    ),
    oauthResources: z.array(
      z
        .string()
        .max(1000)
        .refine(
          (path) => OAUTH_RESOURCE_PATTERN.test(path) && isPlainPath(path.replaceAll(/[{}]/gu, "")),
          "must be a plain absolute path whose { and } only form whole {parameter} segments.",
        ),
    ),
    /** @deprecated The release whose module the host loads, until FUN-180. */
    version: z
      .string()
      .regex(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u, "must be <major>.<minor>.<patch>."),
    /** @deprecated The remote, until FUN-180. */
    module: z.strictObject({
      entry: pathSchema.refine((path) => path.endsWith("/mf-manifest.json"), "must name mf-manifest.json."),
    }),
    /** @deprecated The sidebar entries, until FUN-180. */
    navigation: z
      .array(navigationItemSchema.extend({ children: z.array(navigationItemSchema).optional() }))
      .max(20),
    /** @deprecated The plugin slots the console offers, until FUN-180. */
    slots: z.strictObject({
      offers: z.array(
        z.strictObject({
          id: z.string().regex(SLOT_PATTERN, "must be <slug>.<view>.<place>."),
          description: localizedTextSchema(200),
        }),
      ),
    }),
    /** @deprecated The event types the gateway emits, until FUN-229 names them `<slug>.<resource>.<event>`. */
    events: z.array(
      z
        .string()
        .regex(
          /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*\.[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/u,
          "must be <event_prefix>.<snake_resource>_<past_tense>.",
        ),
    ),
  })
  .superRefine((manifest, context) => {
    const declared = new Set(["use", ...manifest.permissions.map((permission) => permission.name)]);
    if (declared.size !== manifest.permissions.length + 1) {
      context.addIssue({ code: "custom", path: ["permissions"], message: "names must be unique." });
    }
    for (const [index, entry] of manifest.navigation.entries()) {
      for (const item of [entry, ...(entry.children ?? [])]) {
        if (item.permission !== undefined && !declared.has(item.permission)) {
          context.addIssue({
            code: "custom",
            path: ["navigation", index],
            message: `${item.permission} is not a declared permission.`,
          });
        }
      }
    }
    for (const [index, offer] of manifest.slots.offers.entries()) {
      if (!offer.id.startsWith(`${manifest.slug}.`)) {
        context.addIssue({
          code: "custom",
          path: ["slots", "offers", index, "id"],
          message: `must start with ${manifest.slug}.`,
        });
      }
    }
    for (const [index, notification] of manifest.notifications.entries()) {
      if (!manifest.events.includes(notification.event)) {
        context.addIssue({
          code: "custom",
          path: ["notifications", index, "event"],
          message: "must be one of the listed events.",
        });
      }
      for (const member of ["title", "body"] as const) {
        for (const [language, text] of Object.entries(notification[member])) {
          const literal = text.replaceAll(PLACEHOLDER_PATTERN, "");
          if (literal.includes("{") || literal.includes("}")) {
            context.addIssue({
              code: "custom",
              path: ["notifications", index, member, language],
              message: "{ and } may only form {field} placeholders.",
            });
          }
        }
      }
    }
  });

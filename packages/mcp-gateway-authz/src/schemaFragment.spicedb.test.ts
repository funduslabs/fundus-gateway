import {
  checkPermission,
  composeSchema,
  type Relationship,
  type SpiceDbContext,
  writeRelationships,
  writeSchema,
} from "@fundusstack/authz";
import { startSpiceDb } from "@fundusstack/testing";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schemaFragment } from "./index.ts";

/*
 * The schema fragment in a real SpiceDB, composed with the
 * platform's schema as the platform composes it: the examples of the access model
 * and the fail-closed cases. Needs Docker (Testcontainers).
 */

/** The gateway's SpiceDB namespace. */
const NAMESPACE = "mcp_gateway";

/** The platform permissions the base schema refers to, as the fake platform of `@fundusstack/testing` declares them. */
const PLATFORM_PERMISSIONS = [
  "platform.view_directory",
  "platform.manage_users",
  "platform.manage_service_accounts",
  "platform.manage_teams",
  "platform.view_access",
  "platform.manage_modules",
  "platform.develop_modules",
  "platform.manage_services",
];

/** The value of a SpiceDB call; its error fails the test. */
function valueOf<TValue>(
  result: { isOk: true; value: TValue } | { isOk: false; error: { detail: string } },
): TValue {
  if (!result.isOk) throw new Error(`SpiceDB: ${result.error.detail}`);
  return result.value;
}

/** `type:id#relation@type:id[#relation]` as a relationship. */
function relationshipOf(text: string): Relationship {
  const match = /^([^:]+):([^#]+)#([^@]+)@([^:]+):([^#]+)(?:#(.+))?$/u.exec(text);
  if (match === null) throw new Error(`Not a relationship: ${text}`);
  const [, type = "", id = "", relation = "", subjectType = "", subjectId = "", subjectRelation] = match;
  return {
    resource: { type, id },
    relation,
    subject: {
      type: subjectType,
      id: subjectId,
      ...(subjectRelation === undefined ? {} : { relation: subjectRelation }),
    },
  };
}

/** The platform's own states for everyone: `user:*` and `service_account:*`. */
function forEveryone(object: string, relation: string): string[] {
  return [`${object}#${relation}@user:*`, `${object}#${relation}@service_account:*`];
}

/** A state of the gateway's for everyone the tenant's gateway admits: no wildcard. */
function forGateway(object: string, relation: string, tenant = "ten_a"): string[] {
  return [`${object}#${relation}@mcp_gateway/gateway:${tenant}`];
}

/** A tenant whose members hold `mcp-gateway.use` through the built-in role `member`, with the product enabled. */
function tenantOf(tenant: string, members: string[]): string[] {
  return [
    `tenant:${tenant}#enabled_${NAMESPACE}@product:${tenant}_mcp_gateway`,
    ...forEveryone(`product:${tenant}_mcp_gateway`, "principal"),
    `tenant:${tenant}#role@role:${tenant}_member`,
    `role:${tenant}_member#tenant@tenant:${tenant}`,
    `role:${tenant}_member#assignee@user:*`,
    ...forEveryone(`role:${tenant}_member`, `${NAMESPACE}_use`),
    ...members.map((member) => `tenant:${tenant}#member@${member}`),
    `mcp_gateway/gateway:${tenant}#tenant@tenant:${tenant}`,
  ];
}

/** An approved server of the tenant's gateway. */
function serverOf(tenant: string, server: string): string[] {
  return [
    `mcp_gateway/server:${server}#tenant@tenant:${tenant}`,
    `mcp_gateway/server:${server}#gateway@mcp_gateway/gateway:${tenant}`,
    ...forGateway(`mcp_gateway/server:${server}`, "approved", tenant),
  ];
}

/** A tool or prompt of a server, approved unless `approved` is false. */
function itemOf(
  kind: "tool" | "prompt",
  tenant: string,
  server: string,
  item: string,
  approved = true,
): string[] {
  return [
    `mcp_gateway/${kind}:${item}#tenant@tenant:${tenant}`,
    `mcp_gateway/${kind}:${item}#server@mcp_gateway/server:${server}`,
    ...(approved ? forGateway(`mcp_gateway/${kind}:${item}`, "approved", tenant) : []),
  ];
}

let context: SpiceDbContext;
let stop: () => Promise<unknown>;

/** Writes relationships with `touch`. */
async function write(texts: string[]): Promise<void> {
  valueOf(
    await writeRelationships(context, {
      updates: texts.map((text) => ({ operation: "touch", relationship: relationshipOf(text) })),
    }),
  );
}

/** Deletes one relationship. */
async function remove(text: string): Promise<void> {
  valueOf(
    await writeRelationships(context, {
      updates: [{ operation: "delete", relationship: relationshipOf(text) }],
    }),
  );
}

/** Whether `subject` (`user:alice`) has `permission` on `resource` (`mcp_gateway/tool:tol_jira_search`). */
async function has(subject: string, permission: string, resource: string): Promise<boolean> {
  const [resourceType = "", resourceId = ""] = resource.split(":");
  const [subjectType = "", subjectId = ""] = subject.split(":");
  const result = valueOf(
    await checkPermission(context, {
      resource: { type: resourceType, id: resourceId },
      permission,
      subject: { type: subjectType, id: subjectId },
      consistency: { kind: "full" },
    }),
  );
  return result.allowed;
}

beforeAll(async () => {
  const spiceDb = await startSpiceDb();
  stop = () => spiceDb.container.stop();
  context = { spiceDb: spiceDb.endpoint };
  const productPermissions = Object.values(permissions);
  valueOf(
    await writeSchema(
      context,
      composeSchema({
        permissions: [
          ...PLATFORM_PERMISSIONS.map((id) => ({ id, namespace: "platform" })),
          ...productPermissions.map((id) => ({ id, namespace: NAMESPACE })),
        ],
        products: [{ namespace: NAMESPACE, fragment: schemaFragment }],
      }),
    ),
  );
  await write([
    ...tenantOf("ten_a", [
      "user:alice",
      "user:eve",
      "user:bob",
      "user:dave",
      "user:carol",
      "service_account:sac_report_bot",
    ]),
    `tenant:ten_a#assigned_${NAMESPACE}_use@service_account:sac_report_bot`,
    `tenant:ten_a#assigned_${NAMESPACE}_manage_servers@user:carol`,
    ...tenantOf("ten_b", ["user:mallory"]),
    "team:tea_platform#member@user:alice",
    "team:tea_eng#member@user:eve",
    "team:tea_eng#parent@team:tea_platform",
    "team:tea_platform#subteam@team:tea_eng",
    // the Jira server, granted to a team including its subteams.
    ...serverOf("ten_a", "srv_jira"),
    "mcp_gateway/server:srv_jira#tool_grantee@team:tea_platform#all_members",
    ...itemOf("tool", "ten_a", "srv_jira", "tol_jira_search"),
    ...itemOf("tool", "ten_a", "srv_jira", "tol_jira_new", false),
    // a prompt granted to a team without its subteams.
    ...itemOf("prompt", "ten_a", "srv_jira", "pmt_jira_triage"),
    "mcp_gateway/prompt:pmt_jira_triage#grantee@team:tea_platform#member",
    // A grant to a user of another tenant.
    "mcp_gateway/tool:tol_jira_search#grantee@user:mallory",
    // srv_db in observe mode, only bob granted.
    ...serverOf("ten_a", "srv_db"),
    ...forGateway("mcp_gateway/server:srv_db", "observed"),
    ...itemOf("tool", "ten_a", "srv_db", "tol_db_query"),
    ...itemOf("tool", "ten_a", "srv_db", "tol_db_drop", false),
    "mcp_gateway/tool:tol_db_query#grantee@user:bob",
    "mcp_gateway/tool:tol_db_query#grantee@service_account:sac_report_bot",
  ]);
}, 120_000);

afterAll(async () => {
  await stop?.();
});

describe("tool#call and grants", () => {
  it("holds for members of a granted team and its subteams, not for others", async () => {
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);
    expect(await has("user:eve", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);
    expect(await has("user:bob", "call", "mcp_gateway/tool:tol_jira_search")).toBe(false);
  });

  it("does not hold for a user of another tenant, even with a grant", async () => {
    expect(await has("user:mallory", "call", "mcp_gateway/tool:tol_jira_search")).toBe(false);
    expect(await has("user:mallory", "admitted", "mcp_gateway/gateway:ten_a")).toBe(false);
  });

  it("covers a new tool of a granted server only once it is approved", async () => {
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_new")).toBe(false);

    await write(forGateway("mcp_gateway/tool:tol_jira_new", "approved"));

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_new")).toBe(true);
  });

  it("reaches only the direct members of a team granted without subteams", async () => {
    expect(await has("user:alice", "get", "mcp_gateway/prompt:pmt_jira_triage")).toBe(true);
    expect(await has("user:eve", "get", "mcp_gateway/prompt:pmt_jira_triage")).toBe(false);
  });

  it("gives resources and sampling only with their own grants", async () => {
    expect(await has("user:alice", "read_resources", "mcp_gateway/server:srv_jira")).toBe(false);
    expect(await has("user:alice", "sample", "mcp_gateway/server:srv_jira")).toBe(false);

    await write(["mcp_gateway/server:srv_jira#resource_grantee@user:alice"]);

    expect(await has("user:alice", "read_resources", "mcp_gateway/server:srv_jira")).toBe(true);
    expect(await has("user:alice", "sample", "mcp_gateway/server:srv_jira")).toBe(false);
  });
});

describe("observe mode", () => {
  it("admits a call without a grant and still evaluates call", async () => {
    expect(await has("user:bob", "admit", "mcp_gateway/tool:tol_db_query")).toBe(true);
    expect(await has("user:bob", "call", "mcp_gateway/tool:tol_db_query")).toBe(true);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_db_query")).toBe(true);
    expect(await has("user:dave", "call", "mcp_gateway/tool:tol_db_query")).toBe(false);
  });

  it("admits an unapproved tool to nobody", async () => {
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_db_drop")).toBe(false);
  });

  it("is not in force on a server that is not observed", async () => {
    expect(await has("user:bob", "admit", "mcp_gateway/tool:tol_jira_search")).toBe(false);
  });
});

describe("kill switches", () => {
  it("stop a person on every tool, observed or not, and every request", async () => {
    expect(await has("service_account:sac_report_bot", "admit", "mcp_gateway/tool:tol_db_query")).toBe(true);
    const stopped = "mcp_gateway/gateway:ten_a#blocked@service_account:sac_report_bot";

    await write([stopped]);

    expect(await has("service_account:sac_report_bot", "admitted", "mcp_gateway/gateway:ten_a")).toBe(false);
    expect(await has("service_account:sac_report_bot", "call", "mcp_gateway/tool:tol_db_query")).toBe(false);
    expect(await has("service_account:sac_report_bot", "admit", "mcp_gateway/tool:tol_db_query")).toBe(false);
    expect(await has("user:bob", "call", "mcp_gateway/tool:tol_db_query")).toBe(true);

    await remove(stopped);

    expect(await has("service_account:sac_report_bot", "admit", "mcp_gateway/tool:tol_db_query")).toBe(true);
  });

  it("stop a tool, and a server with its tools and prompts", async () => {
    await write(forGateway("mcp_gateway/tool:tol_jira_search", "blocked"));

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(false);
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_new")).toBe(true);

    await write(forGateway("mcp_gateway/server:srv_db", "blocked"));

    expect(await has("user:bob", "call", "mcp_gateway/tool:tol_db_query")).toBe(false);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_db_query")).toBe(false);

    for (const text of [
      ...forGateway("mcp_gateway/tool:tol_jira_search", "blocked"),
      ...forGateway("mcp_gateway/server:srv_db", "blocked"),
    ]) {
      await remove(text);
    }
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);
  });
});

describe("fail closed", () => {
  it("makes a server without a gateway link unavailable", async () => {
    await write([
      "mcp_gateway/server:srv_orphan#tenant@tenant:ten_a",
      ...forGateway("mcp_gateway/server:srv_orphan", "approved"),
      "mcp_gateway/server:srv_orphan#tool_grantee@user:alice",
      ...itemOf("tool", "ten_a", "srv_orphan", "tol_orphan"),
    ]);

    expect(await has("user:alice", "available", "mcp_gateway/server:srv_orphan")).toBe(false);
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_orphan")).toBe(false);
  });

  it("makes a tool without a server link unavailable", async () => {
    await write([
      "mcp_gateway/tool:tol_lost#tenant@tenant:ten_a",
      ...forGateway("mcp_gateway/tool:tol_lost", "approved"),
      "mcp_gateway/tool:tol_lost#grantee@user:alice",
    ]);

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_lost")).toBe(false);
  });

  it("needs every server of a tool linked to two to agree", async () => {
    await write([
      ...serverOf("ten_a", "srv_pending"),
      // The same grant as on srv_jira, so only the approval differs.
      "mcp_gateway/server:srv_pending#tool_grantee@team:tea_platform#all_members",
      "mcp_gateway/tool:tol_jira_search#server@mcp_gateway/server:srv_pending",
    ]);
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);

    await remove("mcp_gateway/server:srv_pending#approved@mcp_gateway/gateway:ten_a");

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(false);

    await remove("mcp_gateway/tool:tol_jira_search#server@mcp_gateway/server:srv_pending");

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);
  });

  it("takes neither a grant nor observe mode from only one of two available servers", async () => {
    await write([
      ...serverOf("ten_a", "srv_left"),
      ...serverOf("ten_a", "srv_right"),
      ...itemOf("tool", "ten_a", "srv_left", "tol_twice"),
      "mcp_gateway/tool:tol_twice#server@mcp_gateway/server:srv_right",
      "mcp_gateway/server:srv_left#tool_grantee@user:alice",
      ...forGateway("mcp_gateway/server:srv_left", "observed"),
    ]);

    expect(await has("user:alice", "available", "mcp_gateway/tool:tol_twice")).toBe(true);
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_twice")).toBe(false);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_twice")).toBe(false);

    await write([
      "mcp_gateway/server:srv_right#tool_grantee@user:alice",
      ...forGateway("mcp_gateway/server:srv_right", "observed"),
    ]);

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_twice")).toBe(true);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_twice")).toBe(true);
  });

  it("takes no approval, stop or observe mode from the gateway of another tenant", async () => {
    await write([
      "mcp_gateway/server:srv_foreign#tenant@tenant:ten_a",
      "mcp_gateway/server:srv_foreign#gateway@mcp_gateway/gateway:ten_a",
      ...forGateway("mcp_gateway/server:srv_foreign", "approved", "ten_b"),
      ...forGateway("mcp_gateway/server:srv_foreign", "observed", "ten_b"),
      ...itemOf("tool", "ten_a", "srv_foreign", "tol_foreign"),
      "mcp_gateway/server:srv_foreign#tool_grantee@user:alice",
    ]);

    expect(await has("user:alice", "available", "mcp_gateway/server:srv_foreign")).toBe(false);
    expect(await has("user:mallory", "available", "mcp_gateway/server:srv_foreign")).toBe(false);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_foreign")).toBe(false);

    // Every approval link has to agree: a stray one to another tenant's gateway keeps it closed.
    await write(forGateway("mcp_gateway/server:srv_foreign", "approved"));

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_foreign")).toBe(false);

    await remove("mcp_gateway/server:srv_foreign#approved@mcp_gateway/gateway:ten_b");

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_foreign")).toBe(true);
    expect(await has("user:dave", "admit", "mcp_gateway/tool:tol_foreign")).toBe(false);
  });

  it("makes an approved server unavailable to a stopped person", async () => {
    await write(["mcp_gateway/gateway:ten_a#blocked@user:alice"]);

    expect(await has("user:alice", "available", "mcp_gateway/server:srv_jira")).toBe(false);
    expect(await has("user:eve", "available", "mcp_gateway/server:srv_jira")).toBe(true);

    await remove("mcp_gateway/gateway:ten_a#blocked@user:alice");
  });

  it("denies everything when the product is not enabled for the tenant", async () => {
    await remove("tenant:ten_a#enabled_mcp_gateway@product:ten_a_mcp_gateway");

    expect(await has("user:alice", "admitted", "mcp_gateway/gateway:ten_a")).toBe(false);
    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(false);

    await write(["tenant:ten_a#enabled_mcp_gateway@product:ten_a_mcp_gateway"]);

    expect(await has("user:alice", "call", "mcp_gateway/tool:tol_jira_search")).toBe(true);
  });
});

describe("console permissions", () => {
  it("follow the tenant-wide permissions and do not come with use", async () => {
    expect(await has("user:carol", "manage", "mcp_gateway/server:srv_jira")).toBe(true);
    expect(await has("user:carol", "approve", "mcp_gateway/server:srv_jira")).toBe(false);
    expect(await has("user:alice", "manage", "mcp_gateway/server:srv_jira")).toBe(false);
    expect(await has("user:alice", "stop", "mcp_gateway/gateway:ten_a")).toBe(false);
    expect(await has("user:mallory", "manage", "mcp_gateway/server:srv_jira")).toBe(false);
  });
});

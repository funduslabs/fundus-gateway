import type { RealOrganization, RealPrincipal } from "../interfaces/RealPlatform.ts";

/** The platform's API. */
const API = "/api/platform/v1";

/** A binding of a secret, as the platform shows it under "Used by". */
export interface PlatformSecretBinding {
  readonly id: string;
  readonly attributes: { readonly reference: string; readonly object: string | null };
  readonly relationships: { readonly consumer: { readonly data: { readonly id: string } } };
}

/** The folder and name of a reference `secret://<folder>/<NAME>`. */
function placeOf(reference: string): { readonly path: string; readonly name: string } {
  const [, folder = "", name = ""] = /^secret:\/\/(.*?)\/?([A-Z_][A-Z0-9_]*)$/u.exec(reference) ?? [];
  if (name === "") throw new Error(`"${reference}" is no reference of a platform secret.`);
  return { path: `/${folder}`, name };
}

/** The id of a folder of the tenant's secrets by its path; `undefined` without one. */
async function findFolder(organization: RealOrganization, path: string): Promise<string | undefined> {
  const found = await organization.owner.expect<{ data: { id: string }[] }>({
    host: organization.host,
    method: "GET",
    path: `${API}/secret-folders?filter[path]=${encodeURIComponent(path)}`,
    status: 200,
  });
  return found.data[0]?.id;
}

/** The id of a folder of the tenant's secrets, created with the folders above it unless it exists. */
async function ensureFolder(organization: RealOrganization, path: string): Promise<string> {
  const known = await findFolder(organization, path);
  if (known !== undefined) return known;
  const name = path.slice(path.lastIndexOf("/") + 1);
  const parent = await ensureFolder(organization, path.slice(0, path.lastIndexOf("/")) || "/");
  const created = await organization.owner.expect<{ data: { id: string } }>({
    host: organization.host,
    method: "POST",
    path: `${API}/secret-folders/${parent}/secret-folders`,
    body: JSON.stringify({ data: { type: "secret-folders", attributes: { name } } }),
    status: 201,
  });
  return created.data.id;
}

/** The id of a secret of the tenant; fails without one. */
async function requireSecret(organization: RealOrganization, reference: string): Promise<string> {
  const { path, name } = placeOf(reference);
  const found = await organization.owner.expect<{ data: { id: string }[] }>({
    host: organization.host,
    method: "GET",
    path: `${API}/secrets?filter[path]=${encodeURIComponent(path)}&filter[name]=${name}`,
    status: 200,
  });
  const id = found.data[0]?.id;
  if (id === undefined) throw new Error(`The organization has no secret ${reference}.`);
  return id;
}

/** Stores a secret of the tenant, as its owner does, with the folders it lies in. */
export async function storePlatformSecret(
  organization: RealOrganization,
  secret: { readonly reference: string; readonly value: string },
): Promise<void> {
  const { path, name } = placeOf(secret.reference);
  const folder = await ensureFolder(organization, path);
  await organization.owner.expect({
    host: organization.host,
    method: "POST",
    path: `${API}/secret-folders/${folder}/secrets`,
    body: JSON.stringify({ data: { type: "secrets", attributes: { name, value: secret.value } } }),
    status: 201,
  });
}

/** Replaces the value of a secret of the tenant, as its owner does. */
export async function replacePlatformSecret(
  organization: RealOrganization,
  secret: { readonly reference: string; readonly value: string },
): Promise<void> {
  const id = await requireSecret(organization, secret.reference);
  await organization.owner.expect({
    host: organization.host,
    method: "PATCH",
    path: `${API}/secrets/${id}`,
    headers: { "if-match": "*" },
    body: JSON.stringify({ data: { type: "secrets", id, attributes: { value: secret.value } } }),
    status: 200,
  });
}

/** Asks the platform to delete a secret of the tenant, as its owner does; returns the answer's status and body. */
export async function deletePlatformSecret(
  organization: RealOrganization,
  reference: string,
): Promise<{ readonly status: number; readonly text: string }> {
  const id = await requireSecret(organization, reference);
  return organization.owner.send({
    host: organization.host,
    method: "DELETE",
    path: `${API}/secrets/${id}`,
    headers: { "if-match": "*" },
  });
}

/** Gives a user or service account a right on a folder of the tenant's secrets, as the owner does. */
export async function grantPlatformSecretRight(
  organization: RealOrganization,
  principal: RealPrincipal,
  grant: { readonly path: string; readonly right: string },
): Promise<void> {
  const folder = await ensureFolder(organization, grant.path);
  const type = principal.type === "user" ? "users" : "service-accounts";
  await organization.owner.expect({
    host: organization.host,
    method: "POST",
    path: `${API}/secret-folders/${folder}/secret-folder-grants`,
    body: JSON.stringify({
      data: {
        type: "secret-folder-grants",
        attributes: { right: grant.right },
        relationships: { principal: { data: { type, id: principal.id } } },
      },
    }),
    status: 201,
  });
}

/** What uses a secret of the tenant, as its page shows it under "Used by". */
export async function readPlatformSecretBindings(
  organization: RealOrganization,
  reference: string,
): Promise<readonly PlatformSecretBinding[]> {
  const listed = await organization.owner.expect<{ data: PlatformSecretBinding[] }>({
    host: organization.host,
    method: "GET",
    path: `${API}/secret-bindings?filter[reference]=${encodeURIComponent(reference)}`,
    status: 200,
  });
  return listed.data;
}

/** Ends every binding of a secret of the tenant, as its owner can at the platform. */
export async function endPlatformSecretBindings(
  organization: RealOrganization,
  reference: string,
): Promise<void> {
  for (const binding of await readPlatformSecretBindings(organization, reference)) {
    await organization.owner.expect({
      host: organization.host,
      method: "DELETE",
      path: `${API}/secret-bindings/${binding.id}`,
      status: 204,
    });
  }
}

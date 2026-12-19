import { sql } from "drizzle-orm";
import { check, type CheckBuilder } from "drizzle-orm/pg-core";

/**
 * The check that the `id` of a table of the gateway's own resources is a
 * UUIDv7 in lowercase (§ 8.7 (1), `createUuidV7`). Adding it fails on a
 * database that still holds the prefixed ids of earlier versions.
 *
 * @param table - The table's name, from which the check is named `<table>_id_uuid_v7`.
 * @returns The check constraint.
 */
export function uuidV7IdCheck(table: string): CheckBuilder {
  return check(
    `${table}_id_uuid_v7`,
    sql`id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'`,
  );
}

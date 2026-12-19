import type { AuditRecord } from "@fundusstack/mcp-gateway-sdk";
import { gatewayFixtures } from "../../../../test/fixtures/constants/gatewayFixtures.ts";
import { fixtureId } from "../../../../test/fixtures/services/fixtureId.ts";

/**
 * In tests, the audit records of the fixtures and 55 older ones, more than a page holds.
 * @returns The records.
 */
export function manyAuditRecords(): AuditRecord[] {
  const many = Array.from({ length: 55 }, (_, index) => ({
    ...gatewayFixtures.auditRecords[1]!,
    id: fixtureId("aud", 100 + index),
    startedAt: new Date(Date.now() - (300 + index) * 60 * 1000).toISOString(),
  }));
  return [...gatewayFixtures.auditRecords, ...many];
}

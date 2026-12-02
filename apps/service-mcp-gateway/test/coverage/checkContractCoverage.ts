/**
 * @file The contract gate (ADR G-0011 §12), run after Cucumber by
 * `pnpm test:features`: every operation that addresses a tenant's resource
 * by path was probed from another tenant, and every operation that
 * declares events wrote one to the outbox. Catalog templates belong to no
 * tenant.
 */
import { checkContractCoverage } from "@funduslabs/testing";
import { coverageDirectory } from "../support/coverageDirectory.ts";

/**
 * Every operation with a path parameter that needs credentials, except the
 * catalog templates: they are the same for every tenant (ADR 0009 §1).
 */
function isTenantResourceOperation(operation: {
  readonly path: string;
  readonly security: readonly (readonly string[])[];
}): boolean {
  return (
    operation.path.includes("{") &&
    operation.security.length > 0 &&
    !operation.path.includes("/v1/templates/")
  );
}

if (!checkContractCoverage({ coverageDirectory, isTenantResourceOperation })) process.exitCode = 1;

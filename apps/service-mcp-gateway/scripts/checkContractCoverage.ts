/**
 * @file The contract gate, run after Cucumber by
^ * `pnpm test:features`: every operation that addresses a tenant's resource
 * by path was probed from another tenant. Catalog templates belong to no
 * tenant.
 */
import { checkContractCoverage } from "@fundusstack/testing-sdk/contract";
import { coverageDirectory } from "../test/support/coverageDirectory.ts";

/**
 * Every operation with a path parameter that needs credentials, except the
 * catalog templates: they are the same for every tenant.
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

const gate = checkContractCoverage({ coverageDirectory, isTenantResourceOperation });
console.log(gate.report);
if (!gate.hasPassed) process.exitCode = 1;

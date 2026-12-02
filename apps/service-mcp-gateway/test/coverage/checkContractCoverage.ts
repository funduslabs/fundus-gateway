/**
 * @file The contract gate (ADR G-0011 §12), run after Cucumber by
 * `pnpm test:features`: every operation that addresses a tenant's resource
 * by path was probed from another tenant, and every operation that
 * declares events wrote one to the outbox.
 */
import { checkContractCoverage } from "@funduslabs/testing";
import { coverageDirectory } from "../support/coverageDirectory.ts";

if (!checkContractCoverage({ coverageDirectory })) process.exitCode = 1;

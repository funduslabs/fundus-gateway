/**
 * @file The generic steps of `@funduslabs/testing`: responses, and the fake
 * platform (organisations, principals, permissions, calls through the
 * platform proxy), whose calls find their documented operation.
 */
import { defineFakePlatformSteps, defineResponseSteps } from "@funduslabs/testing";
import { recordApiCall } from "../support/http/recordApiCall.ts";

defineResponseSteps();
defineFakePlatformSteps({ recordApiCall });

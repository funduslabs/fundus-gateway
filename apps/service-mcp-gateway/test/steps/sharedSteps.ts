/**
 * @file The generic steps of `@fundusstack/testing`: responses, and the fake
 * platform (organisations, principals, permissions, calls through the
 * platform proxy), whose calls find their documented operation.
 */
import { defineFakePlatformSteps, defineResponseSteps } from "@fundusstack/testing";
import { recordApiCall } from "../support/http/recordApiCall.ts";

defineResponseSteps();
defineFakePlatformSteps({ recordApiCall });

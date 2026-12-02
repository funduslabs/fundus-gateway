/**
 * @file The generic steps of `@funduslabs/testing`: responses, and the fake
 * platform (organisations, principals, permissions, calls through the
 * platform proxy), whose calls feed the API coverage gate.
 */
import { defineFakePlatformSteps, defineResponseSteps } from "@funduslabs/testing";
import { recordApiCall } from "../coverage/recordApiCall.ts";

defineResponseSteps();
defineFakePlatformSteps({ recordApiCall });

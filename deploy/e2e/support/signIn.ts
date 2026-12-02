import { callApi } from "./callApi.ts";
import type { CookieJar } from "./CookieJar.ts";
import { expectStatus } from "./expectStatus.ts";
import { readMail } from "./mailpit.ts";
import { totpOf } from "./totpOf.ts";

/** The platform's authentication API. */
const AUTH = "/api/platform/v1/auth";

/** A resource document of the platform. */
interface Document {
  readonly data: { readonly id: string; readonly attributes: Record<string, unknown> };
  readonly meta?: Record<string, unknown>;
}

/**
 * Signs a person in to the platform in the browser `jar`: starts a sign-in,
 * enters the code of the mail "Your sign-in code" and, for an operator,
 * enrols an authenticator app and enters its code (ADR G-0012 §1.5).
 */
export async function signIn(jar: CookieJar, email: string, principalType?: "operator"): Promise<void> {
  const started = expectStatus<Document>(
    await callApi({
      method: "POST",
      path: `${AUTH}/sign-ins`,
      jar,
      body: {
        data: {
          type: "sign-ins",
          attributes: { email, ...(principalType === undefined ? {} : { principalType }) },
        },
      },
    }),
    201,
    `The sign-in of ${email}`,
  );
  const signInPath = `${AUTH}/sign-ins/${started.data.id}`;
  const code = /\b(\d{6})\b/u.exec(await readMail(email, "Your sign-in code"))?.[1];
  if (code === undefined) throw new Error(`The sign-in mail to ${email} holds no code.`);
  const verified = expectStatus<Document>(
    await callApi({
      method: "POST",
      path: `${signInPath}/verify-email-code`,
      jar,
      body: { data: { type: "sign-in-codes", attributes: { code } } },
    }),
    200,
    `The email code of ${email}`,
  );
  if (verified.data.attributes["status"] !== "mfa_enrollment_required") return;
  const enrolled = expectStatus<Document>(
    await callApi({
      method: "POST",
      path: `${signInPath}/enroll-mfa`,
      jar,
      body: { data: { type: "mfa-factors", attributes: { name: "End-to-end suite" } } },
    }),
    200,
    `The authenticator enrolment of ${email}`,
  );
  const uri = enrolled.meta?.["secret"];
  if (typeof uri !== "string") throw new Error("The enrolment holds no otpauth URI in meta.secret.");
  expectStatus(
    await callApi({
      method: "POST",
      path: `${signInPath}/verify-mfa`,
      jar,
      body: { data: { type: "mfa-codes", attributes: { code: totpOf(uri) } } },
    }),
    200,
    `The authenticator code of ${email}`,
  );
}

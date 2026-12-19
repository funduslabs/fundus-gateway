import { err, type IResult, ok } from "@fundusstack/core";
import { callApi } from "./callApi.ts";
import type { CookieJar } from "./CookieJar.ts";
import { expectStatus } from "./expectStatus.ts";
import { installationError } from "./installationError.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import type { IResourceDocument } from "./interfaces/IResourceDocument.ts";
import { readMail } from "./mailpit.ts";
import { totpOf } from "./totpOf.ts";

/** The platform's authentication API. */
const AUTH = "/api/platform/v1/auth";

/**
 * Signs a person in to the platform in the browser `jar`: starts a sign-in,
 * enters the code of the mail "Your sign-in code" and, for an operator,
 * enrols an authenticator app and enters its code.
 *
 * @param jar - The browser whose cookies hold the session afterwards.
 * @param email - The person's email address.
 * @param principalType - `operator` for an operator of the installation; a tenant's person otherwise.
 * @returns Nothing, or the step that failed.
 */
export async function signIn(
  jar: CookieJar,
  email: string,
  principalType?: "operator",
): Promise<IResult<void, IInstallationError>> {
  /** Sends a step of the sign-in and reads its document, answered with `status`. */
  const step = async (path: string, body: unknown, status: number, what: string) => {
    const answer = await callApi({ method: "POST", path, jar, body });
    return answer.isOk ? expectStatus<IResourceDocument>(answer.value, status, what) : answer;
  };
  const started = await step(
    `${AUTH}/sign-ins`,
    {
      data: {
        type: "sign-ins",
        attributes: { email, ...(principalType === undefined ? {} : { principalType }) },
      },
    },
    201,
    `The sign-in of ${email}`,
  );
  if (!started.isOk) return started;
  const signInPath = `${AUTH}/sign-ins/${started.value.data.id}`;
  const mail = await readMail(email, "Your sign-in code");
  if (!mail.isOk) return mail;
  const code = /\b(\d{6})\b/u.exec(mail.value)?.[1];
  if (code === undefined) return err(installationError(`The sign-in mail to ${email} holds no code.`));
  const verified = await step(
    `${signInPath}/verify-email-code`,
    { data: { type: "sign-in-codes", attributes: { code } } },
    200,
    `The email code of ${email}`,
  );
  if (!verified.isOk) return verified;
  if (verified.value.data.attributes["status"] !== "mfa_enrollment_required") return ok(undefined);
  const enrolled = await step(
    `${signInPath}/enroll-mfa`,
    { data: { type: "mfa-factors", attributes: { name: "Installation client" } } },
    200,
    `The authenticator enrolment of ${email}`,
  );
  if (!enrolled.isOk) return enrolled;
  const uri = enrolled.value.meta?.["secret"];
  if (typeof uri !== "string")
    return err(installationError("The enrolment holds no otpauth URI in meta.secret."));
  const totp = totpOf(uri);
  if (!totp.isOk) return totp;
  const mfa = await step(
    `${signInPath}/verify-mfa`,
    { data: { type: "mfa-codes", attributes: { code: totp.value } } },
    200,
    `The authenticator code of ${email}`,
  );
  return mfa.isOk ? ok(undefined) : mfa;
}

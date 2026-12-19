import { err, type IResult, ok } from "@fundusstack/core";
import { callApi } from "./callApi.ts";
import type { CookieJar } from "./CookieJar.ts";
import { expectStatus } from "./expectStatus.ts";
import { installationError } from "./installationError.ts";
import type { IInstallationError } from "./interfaces/IInstallationError.ts";
import type { IResourceDocument } from "./interfaces/IResourceDocument.ts";
import type { ISendSignInStepArgs } from "./interfaces/ISendSignInStepArgs.ts";
import { readMail } from "./mailpit.ts";
import { totpOf } from "./totpOf.ts";

/** The platform's authentication API. */
const AUTH = "/api/platform/v1/auth";

/**
 * Sends a step of the sign-in and reads its document, answered with `status`.
 *
 * @param args - The browser, the path, the document, the expected status and the step's name.
 * @returns The document the step answered, or why the step failed.
 */
async function sendSignInStep(
  args: ISendSignInStepArgs,
): Promise<IResult<IResourceDocument, IInstallationError>> {
  const { jar, path, body } = args;
  const answer = await callApi({ method: "POST", path, jar, body });
  return answer.isOk ? expectStatus<IResourceDocument>(answer.value, args.status, args.what) : answer;
}

/**
 * Starts the sign-in of a person.
 *
 * @param jar - The browser of the sign-in.
 * @param email - The person's email address.
 * @param principalType - `operator` for an operator of the installation; a tenant's person otherwise.
 * @returns The path of the sign-in, or why it could not be started.
 */
async function startSignIn(
  jar: CookieJar,
  email: string,
  principalType: "operator" | undefined,
): Promise<IResult<string, IInstallationError>> {
  const started = await sendSignInStep({
    jar,
    path: `${AUTH}/sign-ins`,
    body: {
      data: {
        type: "sign-ins",
        attributes: { email, ...(principalType === undefined ? {} : { principalType }) },
      },
    },
    status: 201,
    what: `The sign-in of ${email}`,
  });
  return started.isOk ? ok(`${AUTH}/sign-ins/${started.value.data.id}`) : started;
}

/**
 * Enters the code of the mail "Your sign-in code".
 *
 * @param jar - The browser of the sign-in.
 * @param email - The person's email address.
 * @param signInPath - The path of the sign-in.
 * @returns The sign-in after the code, or the step that failed.
 */
async function verifyEmailCode(
  jar: CookieJar,
  email: string,
  signInPath: string,
): Promise<IResult<IResourceDocument, IInstallationError>> {
  const mail = await readMail(email, "Your sign-in code");
  if (!mail.isOk) return mail;
  const code = /\b(\d{6})\b/u.exec(mail.value)?.[1];
  if (code === undefined) return err(installationError(`The sign-in mail to ${email} holds no code.`));
  return await sendSignInStep({
    jar,
    path: `${signInPath}/verify-email-code`,
    body: { data: { type: "sign-in-codes", attributes: { code } } },
    status: 200,
    what: `The email code of ${email}`,
  });
}

/**
 * Enrols an authenticator app and enters its code.
 *
 * @param jar - The browser of the sign-in.
 * @param email - The person's email address.
 * @param signInPath - The path of the sign-in.
 * @returns Nothing, or the step that failed.
 */
async function enrolAuthenticator(
  jar: CookieJar,
  email: string,
  signInPath: string,
): Promise<IResult<void, IInstallationError>> {
  const enrolled = await sendSignInStep({
    jar,
    path: `${signInPath}/enroll-mfa`,
    body: { data: { type: "mfa-factors", attributes: { name: "Installation client" } } },
    status: 200,
    what: `The authenticator enrolment of ${email}`,
  });
  if (!enrolled.isOk) return enrolled;
  const uri = enrolled.value.meta?.["secret"];
  if (typeof uri !== "string")
    return err(installationError("The enrolment holds no otpauth URI in meta.secret."));
  const totp = totpOf(uri);
  if (!totp.isOk) return totp;
  const mfa = await sendSignInStep({
    jar,
    path: `${signInPath}/verify-mfa`,
    body: { data: { type: "mfa-codes", attributes: { code: totp.value } } },
    status: 200,
    what: `The authenticator code of ${email}`,
  });
  return mfa.isOk ? ok(undefined) : mfa;
}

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
  const signInPath = await startSignIn(jar, email, principalType);
  if (!signInPath.isOk) return signInPath;
  const verified = await verifyEmailCode(jar, email, signInPath.value);
  if (!verified.isOk) return verified;
  if (verified.value.data.attributes["status"] !== "mfa_enrollment_required") return ok(undefined);
  return await enrolAuthenticator(jar, email, signInPath.value);
}

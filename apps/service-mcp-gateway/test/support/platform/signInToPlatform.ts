import { totpOf } from "@fundusstack/mcp-gateway-installation";
import { deleteMail, type IMailpitEndpoint, waitForMail } from "@fundusstack/testing-sdk/environment";
import type { PlatformSession } from "./PlatformSession.ts";

/** The platform's authentication API. */
const AUTH = "/api/platform/v1/auth";

/** A sign-in as the platform answers its steps. */
interface SignInDocument {
  readonly data: { readonly id: string; readonly attributes: { readonly status?: string } };
  readonly meta?: { readonly credential?: string };
}

/** Input of `signInToPlatform`. */
export interface SignInInput {
  readonly session: PlatformSession;
  readonly mailpit: IMailpitEndpoint;
  readonly host: string;
  readonly email: string;
  /** `operator` on the base domain; a person of the tenant when absent. */
  readonly principalType?: "operator";
}

/**
 * Signs a person in at a host of the real platform as a browser does: the
 * code of the mail "Your sign-in code" from Mailpit, then, where the
 * platform asks for it (operators always), the enrolment of an
 * authenticator app and its code. The session then holds the person's
 * session cookie for that host.
 */
export async function signInToPlatform(input: SignInInput): Promise<void> {
  const { session, host } = input;
  const started = await session.expect<SignInDocument>({
    host,
    method: "POST",
    path: `${AUTH}/sign-ins`,
    body: JSON.stringify({
      data: {
        type: "sign-ins",
        attributes: {
          email: input.email,
          ...(input.principalType === undefined ? {} : { principalType: input.principalType }),
        },
      },
    }),
    status: 201,
  });
  const mail = await waitForMail({ mailpit: input.mailpit, to: input.email, subject: "Your sign-in code" });
  await deleteMail(input.mailpit, mail.id);
  const code = /\b(\d{6})\b/u.exec(mail.text)?.[1];
  if (code === undefined) throw new Error(`The sign-in mail to ${input.email} has no code:\n${mail.text}`);
  const path = `${AUTH}/sign-ins/${started.data.id}`;
  const verified = await session.expect<SignInDocument>({
    host,
    method: "POST",
    path: `${path}/verify-email-code`,
    body: JSON.stringify({ data: { type: "sign-in-codes", attributes: { code } } }),
    status: 200,
  });
  if (verified.data.attributes.status === "mfa_enrollment_required")
    await enrolAuthenticator(session, host, path);
}

/** Enrols an authenticator app and enters its code, which completes the sign-in. */
async function enrolAuthenticator(session: PlatformSession, host: string, path: string): Promise<void> {
  const enrolled = await session.expect<SignInDocument>({
    host,
    method: "POST",
    path: `${path}/enroll-mfa`,
    body: JSON.stringify({ data: { type: "mfa-factors", attributes: { name: "Test authenticator" } } }),
    status: 200,
  });
  const totp = totpOf(enrolled.meta?.credential ?? "");
  if (!totp.isOk) throw new Error(totp.error.detail);
  await session.expect({
    host,
    method: "POST",
    path: `${path}/verify-mfa`,
    body: JSON.stringify({ data: { type: "mfa-codes", attributes: { code: totp.value } } }),
    status: 200,
  });
}

/**
 * What a person's connection gives an upstream request (ADR 0025 §6, §7):
 * the headers with their access token, or why there are none: `missing`
 * when the person has to connect (again), `unavailable` when the target's
 * authorization server did not renew the token now.
 */
export type PersonalCredential =
  | { readonly headers: Readonly<Record<string, string>> }
  | { readonly missing: string }
  | { readonly unavailable: string };

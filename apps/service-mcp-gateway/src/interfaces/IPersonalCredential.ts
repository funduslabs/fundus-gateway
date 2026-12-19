/**
 * What a person's connection gives an upstream request:
 * the headers with their access token, or why there are none: `missing`
 * when the person has to connect (again), `unavailable` when the target's
 * authorization server did not renew the token now.
 */
export type IPersonalCredential =
  | { readonly headers: Readonly<Record<string, string>> }
  | { readonly missing: string }
  | { readonly unavailable: string };

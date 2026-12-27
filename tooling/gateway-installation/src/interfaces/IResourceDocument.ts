/** A resource document of the platform's API, as a sign-in step answers it. */
export interface IResourceDocument {
  /** The resource: its id and its attributes. */
  readonly data: { readonly id: string; readonly attributes: Record<string, unknown> };
  /** Members beside the resource, such as the `secret` of an authenticator enrolment. */
  readonly meta?: Record<string, unknown>;
}

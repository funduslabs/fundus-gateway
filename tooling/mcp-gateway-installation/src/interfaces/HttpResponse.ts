/** A response of `sendRequest`, read in full. */
export interface HttpResponse {
  readonly status: number;
  /** Header values by lower-case name; repeated headers joined with `, `, `set-cookie` excepted. */
  readonly headers: Readonly<Record<string, string>>;
  readonly text: string;
}

/** A response of `sendRequest`, read in full. */
export interface IHttpResponse {
  /** The HTTP status code. */
  readonly status: number;
  /** Header values by lower-case name; repeated headers joined with `, `, `set-cookie` excepted. */
  readonly headers: Readonly<Record<string, string>>;
  /** The whole body as UTF-8 text. */
  readonly text: string;
}

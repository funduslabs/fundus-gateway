import { describe, expect, it } from "vitest";
import { decodeHeaderValue, encodeHeaderValue } from "@fundusstack/mcp-gateway-upstream";

describe("header values", () => {
  it("keeps printable ASCII as it is", () => {
    expect(encodeHeaderValue("jira__search")).toBe("jira__search");
    expect(decodeHeaderValue("jira__search")).toBe("jira__search");
  });

  it("round-trips values that need Base64", () => {
    for (const value of [
      "Grüße",
      " padded ",
      "=?base64?looks-encoded?=",
      "=?base64?abc",
      "line\nbreak",
      "",
    ]) {
      expect(decodeHeaderValue(encodeHeaderValue(value))).toBe(value);
    }
  });

  it("decodes the transport's example", () => {
    expect(decodeHeaderValue("=?base64?SGVsbG8sIOS4lueVjA==?=")).toBe("Hello, 世界");
  });

  it("keeps a value that only starts like an encoded one", () => {
    expect(decodeHeaderValue("=?base64?abc")).toBe("=?base64?abc");
  });

  it("matches nothing when an encoded value is not Base64", () => {
    expect(decodeHeaderValue("=?base64?not base64?=")).toBeUndefined();
  });

  it("matches nothing when a plain value is not printable ASCII", () => {
    expect(decodeHeaderValue("Grüße")).toBeUndefined();
    expect(decodeHeaderValue("tab\there")).toBeUndefined();
  });

  it("keeps a leading byte order mark", () => {
    expect(decodeHeaderValue(encodeHeaderValue("\uFEFFname"))).toBe("\uFEFFname");
  });

  it("matches nothing when the encoded bytes are not UTF-8", () => {
    expect(decodeHeaderValue("=?base64?/w==?=")).toBeUndefined();
  });
});

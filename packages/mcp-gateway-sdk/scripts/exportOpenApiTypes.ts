// Generates src/generated/v1.ts from the service's OpenAPI document with openapi-typescript.
// openapi-typescript drives the compiler API of TypeScript 5, which TypeScript 7 no longer offers. Instead
// of changing its dependencies (05 Dependencies § 5.5), its import of `typescript` is resolved to
// `@typescript/typescript6`, the last TypeScript with that API, for this process only.
import { writeFileSync } from "node:fs";
import { registerHooks } from "node:module";

const typescript6 = import.meta.resolve("@typescript/typescript6");
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "typescript" && context.parentURL?.includes("/openapi-typescript/")) {
      return { url: typescript6, format: "commonjs", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { default: openapiTS, astToString, COMMENT_HEADER } = await import("openapi-typescript");

const document = new URL("../../../apps/service-mcp-gateway/openapi/v1.json", import.meta.url);
const ast = await openapiTS(document, { emptyObjectsUnknown: true });
writeFileSync(new URL("../src/generated/v1.ts", import.meta.url), `${COMMENT_HEADER}${astToString(ast)}`);

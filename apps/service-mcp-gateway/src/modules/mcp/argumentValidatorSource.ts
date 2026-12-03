/**
 * The source of a worker of the argument validation (`argumentErrorsOf`),
 * plain JavaScript evaluated by `worker_threads`, so the build cannot
 * rewrite it. It compiles pinned input schemas with Ajv (JSON Schema
 * 2020-12), at most `maxCompiled` kept by pinned hash, and answers each
 * task with the failing argument paths, or with the reason the schema
 * admits no call: it cannot be compiled (a remote `$ref`, an invalid
 * keyword value) or it is asynchronous (`$async`). Pinned schemas are
 * untrusted (ADR 0002 §7.4): no `$ref` is ever loaded, only own
 * properties count, unknown keywords and formats are annotations, nothing
 * is logged. A missing or unexpected member is named itself, not its object.
 * It reports `ready` once Ajv is loaded.
 */
export const argumentValidatorSource = `
const { parentPort, workerData } = require("node:worker_threads");
const { Ajv2020 } = require(workerData.ajvPath);
const compiled = new Map();
const pathOf = (error) => {
  const member =
    error.keyword === "required" ? error.params.missingProperty
    : error.keyword === "additionalProperties" ? error.params.additionalProperty
    : undefined;
  return member === undefined
    ? error.instancePath
    : error.instancePath + "/" + String(member).replaceAll("~", "~0").replaceAll("/", "~1");
};
parentPort.on("message", (task) => {
  let validate = compiled.get(task.hash);
  if (validate === undefined) {
    try {
      validate = new Ajv2020({
        strict: false, allErrors: true, validateSchema: false, logger: false, ownProperties: true,
      }).compile(task.schema);
      if (validate.$async) validate = new Error("The input schema is asynchronous.");
    } catch (error) {
      validate = error instanceof Error ? error : new Error(String(error));
    }
    if (compiled.size >= workerData.maxCompiled) compiled.delete(compiled.keys().next().value);
  } else {
    compiled.delete(task.hash);
  }
  compiled.set(task.hash, validate);
  if (validate instanceof Error) {
    parentPort.postMessage({ id: task.id, unusable: validate.message });
    return;
  }
  if (validate(task.args) === true) {
    parentPort.postMessage({ id: task.id, paths: [] });
    return;
  }
  const paths = [...new Set((validate.errors ?? []).map(pathOf))].slice(0, workerData.maxPaths);
  parentPort.postMessage({ id: task.id, paths });
});
parentPort.postMessage({ ready: true });
`;

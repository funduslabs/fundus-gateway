# Architecture decisions

Decisions about this product. Decisions that apply to more than one
repository (tooling, license, repository model) are global ADRs (`G-NNNN`) in
the [workspace repository](https://github.com/funduslabs/workspace/blob/main/docs/decisions/README.md);
shared package contracts are local ADRs of
[fundusstack](https://github.com/funduslabs/fundusstack/tree/main/docs/decisions).
Number ADRs sequentially: `NNNN-<kebab-title>.md` with Status, Date,
Context, Decision, Consequences, Alternatives considered.

| #   | Decision | Status |
| --- | -------- | ------ |

Next up, each before its code: the platform as OAuth authorization server
for MCP clients and batched `FundusEvent` delivery (both follow-up ADRs of
G-0011 in `fundusstack`), and the SpiceDB schema fragment of this product.

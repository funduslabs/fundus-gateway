---
"@fundusstack/mcp-gateway-sdk": minor
---

BREAKING: the published files moved. The subpath `./react` is now built to `dist/react.js` and `dist/react.d.ts` instead of `dist/react/index.*`, and the chunks in `dist/` have new names, so a direct import of a file in `dist/` breaks. Imports by the package's subpaths (`@fundusstack/mcp-gateway-sdk` and `@fundusstack/mcp-gateway-sdk/react`) and the exports' names and behaviour do not change. The sources are sorted into the folders of the code style (`services/`, `hooks/`, `providers/`, `errors/`, `interfaces/`, `generated/`), `src/react.ts` is the entry file of `./react`, and the package tests moved to `test/`, import the package by its name and mock the network with MSW.

---
"@fundusstack/mcp-gateway-contracts": minor
---

BREAKING: the published files moved. The subpath `./extension-points` is now built to `dist/extension-points.js` and `dist/extension-points.d.ts` instead of `dist/extensionPoints.*`, so a direct import of a file in `dist/` breaks. Imports by the package's subpaths (`@fundusstack/mcp-gateway-contracts` and `@fundusstack/mcp-gateway-contracts/extension-points`) and the exports' names and behaviour do not change. The sources are sorted into the folders of the code style (`constants/`, `schemas/`, `services/`, `events/`), and the package tests moved to `test/` and import the package by its name.

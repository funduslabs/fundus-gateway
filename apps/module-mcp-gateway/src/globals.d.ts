/**
 * Whether this build of the console has the guided tour, a constant of the
 * build (`rsbuild.config.ts`). It is replaced by its value wherever it is
 * read, so the build without the tour has nothing that shows it or asks for it
 * (`scripts/checkModuleEntry.ts`). Which build an installation serves is its
 * own setting (README: Guided tour). Undefined outside of a build.
 */
// oxlint-disable-next-line no-var -- only `var` declares a property of `globalThis`
declare var isTourOffered: boolean | undefined;

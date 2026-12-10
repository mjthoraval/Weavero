---
layout: default
title: "Development — Weavero"
description: "Building Weavero, its AI-assisted workflow, third-party assets."
---

{% include features-nav.html %}

# Development

## Build

Plugin source is TypeScript under `src/`. A Zotero plugin ships as a zip with a `.xpi` extension, but the source has to be bundled first:

```bash
npm install        # one-time
npm run build      # esbuild bundles src/ → .scaffold/build/weavero.xpi (+ update.json with the XPI's SHA512 hash)
```

(Through the pre-TypeScript releases there was also a no-Node manual-zip path — `scripts/build.ps1` zipping `src/*` directly. That no longer applies now that `src/` is TypeScript and needs bundling; use `npm run build`.)

## Development

Developed with [Claude](https://claude.ai) and [MCP Server Zotero Dev](https://github.com/introfini/mcp-server-zotero-dev) (hot-reload + privileged-context JS for fast iteration). The full workflow — and a from-scratch guide to building Zotero plugins with an AI agent — is documented at **[Developing Zotero plugins with AI](https://mjthoraval.github.io/Weavero/developing-with-ai)**.

**The AI workflow itself is published in this repo**: [AGENTS.md](https://github.com/mjthoraval/Weavero/blob/main/AGENTS.md) (project guidance for any agent — [CLAUDE.md](https://github.com/mjthoraval/Weavero/blob/main/CLAUDE.md) imports it and adds only the Claude Code specifics), the step-by-step workflows in [.claude/skills/](https://github.com/mjthoraval/Weavero/tree/main/.claude/skills/), path-scoped conventions in [.claude/rules/](https://github.com/mjthoraval/Weavero/tree/main/.claude/rules/), and mechanical gates in [.claude/hooks/](https://github.com/mjthoraval/Weavero/tree/main/.claude/hooks/). Start with **[.claude/README.md](https://github.com/mjthoraval/Weavero/blob/main/.claude/README.md)** for how the pieces fit together and the learning loop that turns every bug into a regression guard plus a process improvement. Contributions made with an AI agent are welcome — the agent will pick these files up automatically; please test what it produces before opening a PR.

The Node toolchain (optional but recommended) provides:

```bash
npm install              # one-time setup
npm run typecheck        # tsc --noEmit, hard-gated to 0 errors
npm test                 # Mocha + Chai inside a temp-profile Zotero
npm run build            # build the XPI to .scaffold/build/
npm start                # hot-reload dev loop (auto-reload on src/ changes)
npm run release          # interactive: bump → tag → push (CI then publishes)
```

Tests run inside a separate Zotero instance against a temp profile — your primary library is unaffected. CI runs the same suite headlessly on every PR and on every push to `main`.

Build/test tooling is all `devDependencies` (nothing from npm ships in the XPI): `typescript` (the `typecheck` gate), `zotero-plugin-scaffold` (the esbuild-based bundler + XPI packer + temp-profile test runner behind `npm run build` / `test` / `start` / `release`), `zotero-types` (Zotero's TypeScript definitions), and `mocha` + `chai` (+ their `@types`).

## Compatibility

- Zotero 10 (the current release) and Zotero 11 (in beta). Weavero is tested on both.

## Third-party assets

The in-document position-bookmark marker uses the `pin-angle-fill` glyph from
[Bootstrap Icons](https://github.com/twbs/icons), MIT licensed. Full notice:
[THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md). The reference matcher
(`src/lib/ref-match.ts`) follows the method of
[Reference Checker](https://github.com/najibprog/zotero-reference-checker) by
najibprog, MIT licensed (notice in the same file). The History menu's annotation
glyph is Zotero's own `annotation.svg` ([zotero/zotero](https://github.com/zotero/zotero),
AGPL-3.0, the same licence as Weavero). Sorting in Zotero's feeds (`src/modules/feeds.ts`)
follows the override of [Zotero Feed Sort](https://github.com/OssifiedSardine/zotero-feed-sort)
by OssifiedSardine, MIT licensed (notice in the same file).

---
layout: default
title: "Development"
description: "Building Weavero, its AI-assisted workflow, third-party assets."
---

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

**The AI workflow itself is published in this repo**: [AGENTS.md](https://github.com/mjthoraval/Weavero/blob/main/AGENTS.md) (project guidance for any agent — [CLAUDE.md](https://github.com/mjthoraval/Weavero/blob/main/CLAUDE.md) imports it and adds only the Claude Code specifics), the step-by-step workflows in [.claude/skills/](https://github.com/mjthoraval/Weavero/tree/main/.claude/skills/), path-scoped conventions in [.claude/rules/](https://github.com/mjthoraval/Weavero/tree/main/.claude/rules/), and mechanical gates in [.claude/hooks/](https://github.com/mjthoraval/Weavero/tree/main/.claude/hooks/). Start with **[.claude/README.md](https://github.com/mjthoraval/Weavero/blob/main/.claude/README.md)** for how the pieces fit together and the learning loop that turns every bug into a regression guard plus a process improvement. Contributions made with an AI agent are welcome — the agent will pick these files up automatically; please start with an issue, and test what it produces: [How to report a problem](../reporting.md#with-claude-code-codex-or-another-coding-agent).

The Node toolchain (optional but recommended) provides:

```bash
npm install              # one-time setup
npm run typecheck        # tsc --noEmit, then check:nulls; hard-gated to 0 errors
npm run test:unit        # Mocha in plain Node, no Zotero, about a minute
npm test                 # Mocha + Chai inside a temp-profile Zotero
npm run build            # build the XPI to .scaffold/build/
npm start                # hot-reload dev loop (auto-reload on src/ changes)
```

Tests run inside a separate Zotero instance against a temp profile — your primary library is unaffected. The full suite is long: to run one file, set `WV_TEST_ENTRIES=test/<name>.spec.js`. CI runs the suite on Ubuntu, Windows and macOS for every pull request to `main` and every push to `main`, except changes to documentation alone. [TESTING.md](https://github.com/mjthoraval/Weavero/blob/main/TESTING.md) says which test to run for which change.

Build and test tooling is all `devDependencies` (the only npm packages in the XPI are ProseMirror's, for the note editor): `typescript` (the `typecheck` gate), `zotero-plugin-scaffold` (the esbuild-based bundler + XPI packer + temp-profile test runner behind `npm run build` / `test` / `start`), `zotero-types` (Zotero's TypeScript definitions), and `mocha` + `chai` (+ their `@types`).

## Compatibility

- Zotero 11 (the current release) and Zotero 10, from 10.0.10 on. Weavero is tested on both. On an older Zotero, the last 1.3.x version of Weavero stays available.

## Developer documents

The protocols and notes behind Weavero's development, for contributors and plugin developers:

- [Developing Zotero plugins with AI](../developing-with-ai.md): from scratch to a live-Zotero workflow
- [Weavero for plugin developers](../plugin-api.md): the small API other plugins can use
- [The `wvpos` link format](../link-format.md)
- [Reference identification](../reference-identification.md): where Weavero fills in for Zotero
- [Feature compatibility across Zotero versions](../compatibility.md)
- [The default-attachment problem](../default-attachment.md): history, prior art and an audit
- [Each wiring entry owns its undo](../adr/0001-each-wiring-entry-owns-its-undo.md) (an architecture decision record)

Test protocols run by hand before a release:

- [Real-input testing](../real-input-testing.md): the pre-release hand pass
- [Gesture and focus testing](../gesture-testing.md): the hand-only checklist
- [Disable, re-enable and reinstall testing](../disable-testing.md)
- [Resilience testing](../resilience-testing.md): persisted-state survival matrix
- [Windows taskbar overlay badges](../taskbar-overlay-testing.md): measured shell behavior and test matrix
- [Compatibility with a notes plugin](../bn-compat-testing.md): test protocol

## Third-party assets

The in-document position-bookmark marker uses the `pin-angle-fill` glyph from
[Bootstrap Icons](https://github.com/twbs/icons), MIT licensed. The reference matcher
(`src/lib/ref-match.ts`) and the sorting in Zotero's feeds (`src/modules/feeds.ts`) follow the
methods of two MIT-licensed projects. The History menu's annotation glyph is Zotero's own
`annotation.svg` ([zotero/zotero](https://github.com/zotero/zotero), AGPL-3.0, the same license as
Weavero). The website's typeface is [Inter](https://github.com/rsms/inter) (SIL Open Font License
1.1). Every notice, in full:
[THIRD-PARTY-NOTICES.md](https://github.com/mjthoraval/Weavero/blob/main/THIRD-PARTY-NOTICES.md).

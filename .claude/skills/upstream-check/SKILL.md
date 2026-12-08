---
name: upstream-check
description: Review a new Zotero beta or upstream change for Weavero impact. Use when the user installs a new Zotero version or asks what changed upstream.
---

# Upstream change review

## 1. Establish the delta

- Installed version + commit: `Zotero.version` / the beta's `+<sha>` suffix.
- Refresh the shared mirrors if stale (`bash your local upstream mirror refresh script`;
  check its last-refresh stamp first — don't refresh reflexively).
- `git log` the mirror (or `gh api repos/zotero/zotero/compare/...`) between
  the previous and new commit. Reader changes: also diff the reader submodule
  pointer and list its commits.
- **A stale or shallow mirror answers "not there" for things that are.**
  Before concluding that upstream has NOT changed, fixed or added something,
  check both the refresh stamp and that the clone has history
  (`git rev-parse --is-shallow-repository`): a shallow mirror's
  `git log --since` returns nothing whatever happened. File contents at HEAD
  are still evidence; history from a shallow clone is not. When the answer
  matters, ask the source of truth
  (`gh api "repos/zotero/zotero/commits?path=<file>&since=<date>"`).

## 2. Triage each commit for Weavero collisions

Walk the high-risk surfaces (each has bitten before):

- itemTree / collectionTree APIs (plural-vs-singular getters THROW on v10),
- row provider / filter interaction (#5658 advanced-search-in-main, #5954),
- reader internals (annotation manager, view setAnnotations, sidebar),
- tabs/session machinery, item pane rendering.
- A PDF.js or reader bump: list every pdf.js / reader API Weavero calls
  (`grep -o "pdfDoc\.\w\+\|pdfDocument\.\w\+\|_internalReader\.\w\+" src/`)
  and check each still exists on the new build (one bridge eval on an open
  PDF). A summary line like "two PDF.js updates" is not a check: it can
  pass while a method Weavero calls (`getOutline2`) is gone and a feature
  breaks for every user.
- A PLATFORM jump (a new Firefox ESR under Zotero): walk Zotero's maintained
  "Zotero N for Developers" page item by item
  (https://www.zotero.org/support/dev/zotero_11_for_developers/), grep the
  source AND the built bundle for each listed API / attribute / CSS
  property, and settle anything Zotero says it "handled" that Weavero also
  touches. Diffing commits misses platform changes no Zotero commit names
  (the menu-icon property `--menuitem-icon`, native search clear buttons,
  boolean-attribute reads).
- A string removed from `zotero.properties` / a `.dtd` (grep the delta's
  locale files for `-` lines): list every `Zotero.getString("<key>")` in
  src/ and test/ for it. Judge it against the build's **en-US** file
  (`jar:file:///C:/Program Files/Zotero/app/omni.ja!/chrome/locale/en-US/zotero/zotero.properties`
  through `Zotero.File.getContentsFromURL`), NOT the running locale: the
  other locales ship a lagging export that keeps the key for a while (en-GB
  kept `general.hide` after en-US lost it). `Zotero.getString` tries Fluent first (`Zotero.ftl`, the
  `-` form of the id), then the key: on en-US a missing key THROWS, on
  every other locale it ECHOES the key -- a label reading "general.hide".
  Read the replacement through `Zotero.ftl.formatValueSync("<id>")` with
  the old key as the Zotero 9/10 fallback (pane.ts `wvHidHideLabel`).

## 3. Check the registers

- The upstream-bugs register — for each entry, evaluate its "Retire when"
  line against the new version; retire workarounds upstream has fixed (a
  stale workaround FIGHTS the native fix).
- A fix counts only once it is RELEASED: in a Zotero version users can
  download, not a commit on Zotero's main or a local source build. Users run
  released builds; a stand-in removed on a commit leaves them with the bug
  until Zotero ships. A fix seen on main gets the removal PREPARED (a branch,
  the condition written down: the first released version that contains the
  commit), and merged when that version is out.
- The reference-identification register (the maintainer's tracking notes):
  Weavero's own reading of reference lists and citations where Zotero finds
  none. Each rule names TEST FILES from the maintainer's library; rerun its
  check on them with the new version (read-only: the reader's overlays by
  type, references Zotero flags), log the date, version and result, and
  retire or narrow every rule Zotero now covers natively.
- The itemTree column-sort patch is a SOURCE patch — re-apply after every
  source pull; check whether upstream finally fixed it.
- Watched threads (zotero-dev posts, unanswered reports) — check for replies.

## 4. Upstream's own test suite (source build only)

Zotero ships a Mocha suite (`test/tests/`, runner `test/runtests.sh`
targeting the `app/staging` binary — needs the source build at
a local zotero/zotero clone you have built). Name the test files as
positional arguments (`libraryTree`, without "Test.js"). `-f` is NOT a file
flag: it stops at the first failure -- keep it (upstream's CLAUDE.md: failures
cascade), and explain each failure before re-running. `-b` skips the bundled
translator install, so translating tests fail -- never use it for a regression
run (a feed-translation failure can be the flag's own).

- after each source pull + column-sort patch re-apply:
  `test/runtests.sh -f collectionViewItemTree itemTreeRow libraryTree`
  (there is no `itemTreeTest.js` on main since 2026-10)
- to disambiguate "upstream regression vs Weavero interaction" when a beta
  changes filter/search/tabs behaviour: run the matching upstream tests on
  the bare build.
- when escalating a bug upstream: a failing upstream test beats prose.

It cannot load Weavero — the plugin's own suites stay the Weavero gates.


## 5. Verify, don't guess

For anything that looks like a collision, verify against the live beta via
the bridge before claiming impact. Report: relevant commits, verified
collisions, retired/kept workarounds, and any action items — with the
distinction between "verified" and "needs live testing" explicit.

## Revisit when

- zotero/zotero moves off GitHub, or the reader or pdf.js stop being separate
  repositories: §1's delta (mirror log, compare API, submodule pointer).
- Zotero changes its beta channel or how a fix reaches users: §3's "counts
  only once RELEASED" names the new channel.
- Zotero stops publishing "Zotero N for Developers" pages, or replaces them
  with a changelog: §2's platform-jump walk.
- Zotero's strings move entirely to Fluent: §2's removed-`.properties`-key
  check retires.
- Zotero's own test runner can load a plugin: §4's "cannot load Weavero"
  changes, and upstream tests can become Weavero gates.

Eval: [../../skill-evals/upstream-check/](../../skill-evals/upstream-check/) -- run it after editing this file.

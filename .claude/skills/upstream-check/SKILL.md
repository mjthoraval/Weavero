---
name: upstream-check
description: Review a new Zotero beta or upstream change for Weavero impact. Use when the user installs a new Zotero version or asks what changed upstream.
---

# Upstream change review

## 1. Establish the delta

- Installed version + commit: `Zotero.version` / the beta's `+<sha>` suffix.
  A writable tarball install updates itself: read `app/application.ini`'s
  `Version`, never the folder name; keep pinned copies read-only (2026-12-08).
  The previous beta's commit: the CI log of its last test run names it.
  The base of the delta is the last version CHECKED (the latest report or
  register entry), not the number before (2026-12-17). The beta Zotero serves
  now: `https://www.zotero.org/download/client/dl?channel=beta&platform=win-x64`
  redirects to the versioned installer (`+<sha>`); guessed manifest URLs 404.
- Refresh the shared mirrors if stale (`bash your local upstream mirror refresh script`;
  check its last-refresh stamp first — don't refresh reflexively). A stale
  stamp may still hold the target: `git merge-base --is-ancestor <new> origin/main`
  plus a log of the range proves it complete, no refresh needed.
- `git log` the mirror (or `gh api repos/zotero/zotero/compare/<old>...<new>`)
  between the previous and new commit. Reader changes: also diff the reader
  submodule pointer (the contents API gives it per commit) and list its commits.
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
- Zotero now does something Weavero did: add its line to
  `test/upstream-twins.json` in the same session. `test/upstream-twins.spec.js`
  then stays red on that Zotero until Weavero's part stands down (`nativeOff`).
  Two such doubles had sat in the notes for weeks (2026-12-26).
  A new wiring entry says it from the start (`nativeOff`, `twins` or `noTwin`);
  each check takes a few of the old ones off `notSaid` and lowers its count.
- A PDF.js or reader bump: list every pdf.js / reader API Weavero calls
  (`grep -o "pdfDoc\.\w\+\|pdfDocument\.\w\+\|_internalReader\.\w\+" src/`)
  and check each still exists on the new build (one bridge eval on an open
  PDF). A summary line like "two PDF.js updates" is not a check: it can
  pass while a method Weavero calls (`getOutline2`) is gone and a feature
  breaks for every user. Read the reader / pdf.js diff for BEHAVIOUR changes
  too, not only removed APIs: a reader bump swapped Zotero's whole citation
  detection (beta.11, 2026-12-14), and a speed gain is predicted only from the
  diff (eager or lazy init). Specs keyed on the Zotero version break when the
  behaviour moves between betas: key them on the reader's own option
  (`pv._options.linkScan`).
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
  the old key as the Zotero 10 fallback (pane.ts `wvHidHideLabel`).
- A security hardening (a new choke point for a URL scheme, a CSP): grep
  Weavero for its OWN launchers of each scheme -- a Weavero path that takes
  over a click (note links -> `_launchURL`) bypasses upstream's choke point
  (`loadLinkURI`) (2026-12-06).
- An upstream PR: split `gh pr diff` by file and grep src/ for each changed
  member. The collisions sit in return-value changes of functions Weavero
  wraps (`Reader.open` / `Notes.open` returning an existing tab), and in the
  PR's own changed callers of them, not in its new APIs (2026-12-11). To
  settle one: build the PR head from source, run it on a dev profile (enable
  Weavero there first: a source profile may hold it user-disabled), probe the
  return values through the bridge; `ZOTERO_PLUGIN_ZOTERO_BIN_PATH` points
  the test runner at that build.

## 3. Check the registers

- First grep the tracking registers for the target sha: a commit may be
  triaged already (2026-12-08). A beta of security fixes: compare its delta
  with the maintainer's own security findings list (it matched 4 of 5 items
  at once, 2026-12-17).
- Then run the maintainer's thread check, when present (the register's header
  names the command): it lists the Zotero commits that link a thread or issue
  of the register and that it does not name yet. Write each one there (its
  sha, and whether it fixes the entry); done when it lists none. A passing gate or a skipped tripwire does not show that
  Zotero has not fixed the bug.
- The upstream-bugs register — for each entry, evaluate its "Retire when"
  line against the new version, after checking that the entry's status line
  is current (an entry said a change was not in the tree; it was); retire
  workarounds upstream has fixed (a stale workaround FIGHTS the native fix).
- A fix counts only once it is RELEASED: in a Zotero version users can
  download, not a commit on Zotero's main or a local source build. Users run
  released builds; a stand-in removed on a commit leaves them with the bug
  until Zotero ships. A fix seen on main gets the removal PREPARED (a branch,
  the condition written down: the first released version that contains the
  commit), and merged when that version is out. Check the stable branch too
  (`gh api "repos/zotero/zotero/commits?sha=<stable branch>"`), not only main.
  A reader fix is in a build when the reader submodule at that build's
  `+<sha>` holds it (contents API), not when it is on the reader's main.
- The same holds for Weavero's side: when an upstream change needs a Weavero
  fix, check the fix is in a PUBLISHED Weavero tag (`git tag --contains <fix>`,
  `gh release list`). A fix on the dev line only left a released version
  broken when a stable Zotero shipped the change (2026-12-06).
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
the bridge before claiming impact. A spec red on the new beta: run the same
tree and specs on the previous beta as a control (a recent gate of the same
tree serves) before blaming either side. Before judging a hotfix release,
`git diff <released tag>..<candidate> -- <file>` shows whether the released
version shares the risky code (2026-12-14).

A grep is a lead, never a finding. Before saying that Weavero causes a Zotero
log line, or is exposed to a change (2026-12-22, two wrong claims in one check):

- a warning: read the Zotero code that emits it, up to its caller. One meant
  for an option Weavero passes was logged for every column, passed or not; the
  "fix" would have hidden Weavero's columns.
- a changed function: read each matched line, never the count or the name
  (`getContentsFromURLAsync` is not `getContentsFromURL`).

Until read, the report says "needs checking" and no fix is briefed.

## 6. Report to the maintainer

Every new version, beta or release, gets one (the maintainer, 2026-12-22), in
five parts, each line marked "verified" (how) or "needs live testing":

1. the steps taken: the delta's two ends, what was read, what was run;
2. new code and features; 3. bugs fixed;
4. how each meets Weavero: collisions, workarounds retired or kept;
5. the fixes planned.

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

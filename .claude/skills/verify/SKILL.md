---
name: verify
description: The Weavero build-install-verify cycle. Use whenever a Weavero build is to be made or installed ("install the latest work", "make a build", "put it in my Zotero", a branch build to try, a reinstall), and after any src/ change: the full cycle gets the new code running and proven in the live Zotero; §0's light mode is only for an intermediate commit on a feature or fix branch. Also the reference for version bumping (which -dev.N or branch suffix) and for which specs to run on which Zotero versions.
---

# Build → install → verify cycle

## 0. Light or full

Claude Code's instructions ask for this skill right before each commit,
except docs or tests; this section also sets the checks for a tests-only
commit. **Full whenever ANY full trigger below applies; light only when
none does.**

- **Full** (§1-§6, the whole cycle). Triggers:
  - a merge (branch skill §3), any install, any build handed to someone,
    a release;
  - a commit on the dev line (`devline`): the loaded build
    must follow its tip. Light there only when the full cycle follows
    before the work burst ends;
  - a `src/` change to code that needs a Zotero window: every `src/` file
    except those a `test/unit/*.unit.ts` spec imports (only those run
    without Zotero). §4's live check is what proves the others.

  The full cycle covers the light commits before it.
- **Light**: an intermediate commit on a feature or fix branch that hits
  no full trigger. `npm run typecheck` (0 errors), `npm run test:unit`
  (seconds, no Zotero), `node scripts/check-any.mjs` and `check-lint.mjs`
  (seconds; the build's ratchets, else a branch of light commits meets
  them all at the bump, 2026-12-15), and the targeted spec of the touched file only
  when it is quick and goes through the runner queue at once (§5, "One
  machine, one queue"); else say it waits for the full cycle. No bump, no
  build, no install: nothing new runs anywhere.
  - A commit that changes only `test/` or `.claude/hooks/` (executable
    code too) is light, not exempt: the typecheck (it covers `test/`; a
    broken spec breaks the next build) and, where the script exists,
    `npm run test:diff` to show no test was weakened.
- **Neither**: docs only (`docs/`, `*.md`, `.claude/` outside `hooks/`).

## 1. Version bump (every cycle, no exceptions)

- Iterating: `-dev.N` of the NEXT version (`0.18.5` → `0.18.6-dev.1`, then
  `-dev.2`, …). Never a bare clean version for work-in-progress.
- One `N` per code state, NEVER reused: every build whose code differs gets a
  fresh `-dev.N` — including rebuilds of an amended commit and instrumented
  diagnostic builds. Reusing a number breaks "which code is running?" and
  "which version replaced which". A commit may span several N; a single N
  must never span several code states.
- Branch builds get their own suffix (`-defatt.N`, `-fx153.N`), never the dev
  line's `-dev.N`.
- Bump in `src/manifest.json` AND `package.json` (and `package-lock.json` if
  present) — versions must match. Zotero won't reinstall an identical version.
- Build BEFORE committing a fix and its bump: `npm run typecheck` alone
  misses the prebuild ratchets (§2: `check:any`, `check:ignored`, `check:lint`; a new
  `src/lib` file trips them most often), and a commit made first is left
  with no build, or with a fix-up commit and a second `-N` after it.
- Publish ≠ release: squash-pushing dev commits does NOT reset the cycle —
  `-dev.N` continues on the same next-version target; only an actual release
  (bare version + tag) starts a new one.

## 2. Build

```bash
npm run build
```

`prebuild` runs typecheck — 0 errors is non-negotiable — then `check:features`,
`check:any` (explicit `any` may not go up), `check:ignored` (nor errors
ignored without a word: handle it, or `// ignored: <why>`) and `check:lint` (the Oxlint
ratchet: a file's count for a rule, or of
disable directives, may not go up; `npm run lint` shows the new finding:
fix it). Lower the baseline with `node scripts/check-lint.mjs --update`;
CI fails on a stale one. Only a merge that brings in another branch's
findings, a tsconfig change or an Oxlint upgrade may raise it:
`--update --allow-raise "<reason>"`, src/ committed, in its own `build:`
commit (moved code: `--update --allow-move`). If prefs.html or the
manifest changed, their rules files carry the extra checks.

## 3. Install into the RUNNING Zotero

- First check WHICH profile is running: `PathUtils.profileDir` via
  `zotero_execute_js` — install into the DEV profile, never a real library.
- Stage `.scaffold/build/weavero.xpi` somewhere stable ONLY when the build
  exited 0 (a failed build leaves the previous XPI there, which a copy then
  stages under the new name), and read the staged XPI's manifest version
  back before installing or handing it over. Then
  `zotero_plugin_install`, then FORCE-RELOAD past the bytecode cache
  (AddonManager `addon.reload()`), else the old code keeps running.
  Read the installed version from the add-on itself (AddonManager
  `addon.version`), never from the profile's `extensions.json`: a swapped
  XPI can leave the old version string there (2026-12-13).
- Before replacing a build, read what the installed one is (its version
  and suffix): a branch or trial build there may carry work the new build
  lacks, and installing over it removes what the user is trying (a dev
  build held back from a trial on 2026-12-20). Ask first in that case.
- Note: an install only persists in the profile that was running; after a
  profile switch, re-install there too.

## 4. Live verification

- Verify the actual change via the bridge: DOM state, row counts, computed
  styles, screenshots. Keep evals short; store results on a `Zotero._wv*`
  global before heavy async work so a bridge hiccup doesn't lose them.
- A visual check of position (marks against text lines, an icon against its
  siblings) is judged on a crop at 100 % or more of the user's zoom, with
  positions measured from the DOM where they exist; never on a whole page
  shrunk to fit, where a few pixels off reads as "on the line" (2026-12-14:
  16 marks called aligned from a half-scale page; the user's zoom showed
  marks 12-16 low).
- No bridge (the test runner, or the user's instance off limits): a temporary
  probe spec, never committed, screenshots the runner's window itself --
  `win.browsingContext.currentWindowGlobal.drawSnapshot(rect|null, 1,
  "white")` onto a canvas, `IOUtils.write` the PNG -- and
  `Services.prefs.setIntPref("ui.systemUsesDarkTheme", 0|1)` switches light
  and dark live for a shot of each. Move the
  probe out before `npm run build`: the typecheck covers test/.
  An open XUL menu (menupopup, panel) is a window of its own: drawSnapshot
  never paints it. The probe writes the menu's `getOuterScreenRect()` times
  `devicePixelRatio` to a request file and a helper script outside Zotero
  grabs exactly that rectangle off the screen (PIL `ImageGrab`, per-monitor
  DPI aware, the virtual desktop's origin subtracted), nothing around it.
  And a scroll of a PDF view closes
  Zotero's overlay popups: scroll first, wait, then open the popup.
- Timing measurements: beware sampling inside a CSS transition or debounce
  window — a wrong first read cost a false "dimming is broken" alarm once.
- **A hidden or occluded window suspends `requestAnimationFrame`**: what it
  drives freezes silently (pdf.js's `pdfViewer._location` stops tracking
  scroll; the filter matrix captures no paint timing). Check
  `window.document.hidden` BEFORE trusting a scroll, position or paint
  reading, and say so rather than report a frozen one.
- Hot reload leaves stale DOM handlers in open reader tabs — reopen the tab
  before judging reader behaviour.
- Synthetic clicks/keys are `isTrusted: false`; XUL handlers may ignore them.
  Drive plugin methods directly, or flag the check as needs-human-hands.
  Changed a press, drag, key, focus or popup handler: hand the user the
  matching case of [docs/real-input-testing.md](../../../docs/real-input-testing.md),
  or, if none matches, add one there (gesture, expected result, code, why a
  spec cannot prove it) and hand that over.
- Never mutate the user's library for a test when a DOM-only probe works; if
  data must be created, create it, verify, and REMOVE it in the same session
  (check WHERE a bookmark/item lives before restoring stores). Created items
  carry a marker in Extra (`Weavero test example`); before the session ends,
  and before any install into that profile, search for the marker and remove
  what is left; before diagnosing "copies" in a real library, read Extra and
  the DOI (2026-12-21: two invented items left by a mockup 3 days earlier
  made a real card ask the user to choose, and were first taken for copies).

## 5. Test suite etiquette

- **Pure logic: a unit test first (MJT 2026-11-29).** A change to pure logic
  -- anything in `src/lib/`, or a helper that needs no Zotero, no window --
  gets its `test/unit/*.unit.ts` case BEFORE the code: for a fix or a
  behaviour change, red on the old code and green on the new; for new logic,
  its cases land with it. `npm run test:unit` (plain Node, seconds; CI runs it
  too). A table row per case; for a fix, the failing input as the user
  reported it. The in-Zotero specs still guard the UI and the Zotero data
  around that logic -- the unit test is the first gate, not the only one. A
  new unit file proves its teeth once: break the function it guards, see it
  fail, restore. Which test layer covers what: `.claude/README.md`.
- `npm test -- --exit-on-finish`, run in background with the log redirected;
  MONITOR the log (it can stall at 0 bytes on a profile lock) — bounded
  checks, never blind waits, and answer the user immediately if they check in.
- Afterwards kill any orphaned temp-profile `zotero.exe` (the one launched
  with `--profile …/.scaffold/test/profile`) — never the user's instance.
- A run that fails at once with `"before all" hook in "{root}"` (the 90 s
  Zotero-readiness wait in 000-helpers) proves nothing about the code: look
  for another clone's runner (`--profile …\<clone>\.scaffold\test\profile`
  in the process list) and rerun when it is gone.
- Frequency: popups specs after touching popup code; targeted specs for
  suite-covered machinery; the merge tier and the FULL suite where "The merge
  tier, then one full run a day" below says, or on request.
- **Which specs.** Day to day, and on a branch, run what the change needs:
  `npm run test:pick -- --list` (scripts/pick-specs.mjs) lists the specs that
  name what the diff changed, plus a base set (popups, compat, reader-leak,
  prefs-defaults, option-gates), and prints the `WV_TEST_ENTRIES` value. Run
  them on Zotero 11 and on Zotero 10. It follows the
  IMPORT GRAPH -- a `src/lib/` change picks the specs of the methods that use
  it, each pick printed with the changed file that led to it. It says "run
  the full suite", with the reason, when `src/index.ts` or the scaffold config
  changed, when a changed file cannot be followed, or when more than half of
  the suite is picked; then do. `--base A --head B` tries it on any range.
- **The merge tier, then one full run a day** (MJT 2026-11-30: the full
  suite grew from 6 to 46 min on Zotero 11 and 63 on Zotero 10, and a full
  gate at every merge held his machine ~2 h per dev build, six times a day).
  A merge into the dev line runs the MERGE TIER on Zotero 11 (branch skill
  §3 step 4): `npm run test:fast -- --base <the dev line before the merge>
  --head HEAD` -- every spec file of at most 30 s, plus what pick-specs picks
  for the merge, however long (~25 min; `--list` shows what is left out).
  The times: test/spec-times.json, refreshed after each green daily run (as
  below); `--times <record>` takes a newer full run's record meanwhile. A
  spec that runs only when named (an audit such as l10n-fit) stays out
  unless picked. The FULL suite runs once a day on the day's dev-line tree,
  on every Zotero version of the gate, on an idle machine, and at a release;
  never again on the same tree (a fast-forward of a tree that already passed
  reuses its runs). A red in the daily run is traced to its merge and fixed
  before the next merge (branch skill §3 step 4). Zotero 10 gets full runs
  only then; in between, its picked specs. Weigh each run's cost: a spec's
  time is in the last full run's record, its benefit is what it can catch
  that a cheaper run cannot.
  A release candidate that differs from the last tree whose full runs passed
  on both versions ONLY by the version files reuses those runs (release skill
  §3): `git diff --stat <tested> <candidate>` lists nothing but
  `src/manifest.json`, `package.json`, `package-lock.json`.
- **Full runs record their times.** Run them with
  `WV_TEST_TIMES=<folder>/<tag>-times.json` (each spec file's wall time,
  test/000-helpers.spec.js); after a green full run on each Zotero major,
  `node scripts/spec-times.mjs --json <file>` refreshes `test/spec-times.json`
  -- the table CI's shards are balanced by (`--predict 2,3` shows the parts;
  `npm run check:ci-time` says when a CI job would pass its time limit)
  -- committed as `test:`.
- Full runs go to an idle machine (overnight when possible): they take ~46
  min on Zotero 11 and ~63 on Zotero 10 (2026-11-29), and a runner in use
  competes with the user's instance. Never start one while the user works:
  the maintainer's notes name the launcher that waits until they are away.
- A symptom seen ONLY in the runner is the runner's until a normal Zotero
  shows it too (bridge-driven in the dev profile, and by hand): the
  scaffold's Browser Toolbox (`--jsdebugger`, `server.devtools`, kept false
  in zotero-plugin.config.ts) can make the runner's Zotero look as if each
  reader leaks memory. The full suite peaks near 2 GB; the quit trace's
  MEM/MEMGROW lines (000-helpers) name the heavy specs.
- SEQUENCE: install first, then run the suite at once, in parallel with the
  user's own testing -- never hold the install behind a run, and never
  hold a run waiting for the user to confirm the feature: the user tries
  each build while the suite runs. Per
  code state: build, install into the running instance, short live check,
  tell the user it is in, THEN start the runs in the background and report
  them when they finish; a problem the user's hands find means fix,
  reinstall, rerun. The runner launches its OWN Zotero (CPU, a window that
  can take focus): say when a long run starts.
- Perf-relevant changes (filter apply path, per-row rendering, reader
  load): run the matching `bench/` suite (TESTING.md Level 5) —
  `bench-filter-search.js` times filter/search per dimension, mode and
  window (it superseded bench-weavero-ui's filter numbers, whose 5s poll
  cap returned -1 on a real library). Compare against
  `work/perf-baselines.json`; >1.5x = flag it. For "where did the time
  go", re-run with `Zotero._wvBenchProfile = true` and read the WV
  markers in the saved Gecko profile.
- Touched filter/search/reader-filter machinery: run the live suites via
  `test/live/run-all.js` (core profile) -- same sequencing as the full npm
  suite above (install first, runs at once in parallel). Pre-release:
  `full` (adds the matrix).
- **Speed and accuracy, per feature.** A change to a feature
  that has a speed check (a bench, a timing spec) or an accuracy check (a
  gold set measuring how often a heuristic is right: reference
  identification, outline headings, Cited by matching...) runs that check
  too, and compares with its last value; a heuristic change is kept only if
  no set gains a wrong answer. Match the two runs' answers by the item's id,
  not by its text: a text-keyed diff counts one hit whose text changed as
  one lost and one gained (2026-12-14). The maintainer's coverage table of features x
  review dimensions (when present) says which checks exist; a feature that
  has none gets a line there, so the periodic review can add one.
- **One machine, one queue.** Every Zotero runner (suite, bench, probe) goes
  through the suite lock, full suites alone; several runs are chained in one
  queued script, never started by several agents at once (parallel starts
  queue behind each other and can hold a release gate for hours).
- **A second runner, when there is one.** When the maintainer's private
  conventions name a parallel Linux runner, every full run (and the long
  targeted batches they name) ALSO runs there, started as soon as the tree is
  ready, never waiting for the main test machine. Read its reds first and fix
  them, so the main machine tests a fixed tree; label the reds seen on Linux
  only. The main machine's full run stays the last check before a release or
  an install into the user's own Zotero. The runner's own limits (its lock,
  priority, load guard, disk floor) are in those conventions.

## 6. Report

Confirm with the version in the link text, e.g.
`[View the rebuilt XPI — v0.18.6-dev.3](weavero-v0.18.6-dev.3.xpi)`, state
what was verified with evidence, and list any remaining manual checks at the
end. Say what you left: any warning, failing or skipped check you decided to
accept, and why — never silently. Commit in logical units (feature/fix commit separate from the `chore:`
bump; never `git add -A`).

## Revisit when

- Zotero ships a test runner of its own that loads plugins: §5's temp-profile
  runner, its orphan cleanup and its readiness failures may go.
- The scaffold changes its test or build command, or its output path
  (`npm test -- --exit-on-finish`, `.scaffold/build/weavero.xpi`): §2, §3, §5.
- The full suite moves to CI only: §5's merge tier and daily full run, the times
  table and the one-queue rule move with it.
- The gate's Zotero versions change (a Zotero 12 beta appears, Zotero 10
  leaves the compatibility matrix): §5's "Z11 + Z10" pairs follow.
- Zotero or the bridge offers a supported hot reload: §3's force-reload and
  the stale-handler cautions of §4 are re-checked.

Eval: [../../skill-evals/verify/](../../skill-evals/verify/) -- run it after editing this file.

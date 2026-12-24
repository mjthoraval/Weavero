---
name: bugfix
description: Diagnose and fix a Weavero bug. Use when the user reports broken or unexpected behaviour. Repro-first discipline, instrumentation rules, and verification standards that this project's bug history has made mandatory.
---

# Bug diagnosis and fix workflow

When the user is *describing* a problem or asking what's happening, the
deliverable is the DIAGNOSIS — report findings and stop. Apply the fix only
when they ask (or when the report clearly requests one).

## Step 1: Reproduce before theorizing

- A report written by someone else (an issue, a forum post) is read
  critically before any fix is proposed: restate it, list the other
  readings, find the settings that may already do it (`src/prefs.html`,
  `prefs-table.ts`: one did, 2026-12-17) and let the maintainer confirm
  first. The maintainer's private `issue-review` skill, when present, is
  the full procedure.
- Get the exact repro steps. If the user reproduced something scripts can't,
  suspect MANUAL-GESTURE state (focus, reveals, twisty clicks, drags) — the
  grey-pair bug took five days because scripts never populate gesture-driven
  state.
- For named UI elements: grep the source AND dump the live DOM before matching
  on anything. Two wrong guesses = stop and go to ground truth.
- Check the tracking registers first (the maintainer's private `work/`
  notes when present; otherwise open issues and `docs/` test protocols) —
  the answer may be known. Grep them for the failure's exact words.
- Track the bug on Weavero ALONE: disable every other plugin the bug does
  not need (Better Notes, Better BibTeX, …) before the first repro, and
  re-enable them afterwards. Keep a companion only when the bug is about
  Weavero's interaction with it. Text Weavero never wrote (a panel in
  another language): grep the other plugins' shipped code for the literal
  text first (one hard-coded it, 2026-12-11).
- A failing test: read the assertion's RECEIVED value in full before
  theorising, then run the spec alone on the branch. A flag of Weavero's in
  a dumped object named the cause of an "unexplained, order-dependent" red
  that was neither (2026-12-07). Where it is red is read in the logs, per
  platform (grep the failing title), never taken from a relayed summary: a
  "red on Windows too" was green in every Windows log (2026-12-08).
- A rule quoted in a brief ("no runner on this machine", "not allowed
  here") is checked at its source file before it stops a repro
  (2026-12-06: a local repro was refused on a misquoted rule).
- Gecko behaviour a fix or review relies on (an event that never reaches
  the DOM: widget code; where a popup is kept on screen) is read in
  Firefox's source and quoted file:line: `git show HEAD:<path>` in the
  mirror reads files outside its checkout, or fetch the raw upstream file
  (2026-12-06/12). Synthesized input cannot replay such an event: the
  guard checks what the fix sets, plus a real-input protocol entry.
- A bug in text read from a PDF: reproduce it offline first, from a
  read-only copy ([probes.md](probes.md) says how).

## Step 2: Instrument correctly

- **Instrumentation masks races.** For timing-family bugs, wrapping the code
  path or fast polling can drop a ~50% failure rate to 0. Verify with plain
  repetition loops only; anything under ~1/8 needs many more runs to call
  fixed. What works: a LIGHT probe -- one timestamp per event, state
  snapshots at a few points, plain loops (19/20 red, then 0/20 with the
  fix; one 10-ms timeline separated three causes in one run, 2026-12-06/07);
  or read-only state before the action and, only on a failure, the same
  action again with a spy (2026-12-08).
  A probe copies the failing spec's timing exactly (no added pause, the
  same cases first): diff it against the guard before reading its green as
  evidence -- a 300-ms pause hid the race behind a crash (2026-12-07).
- Measure before naming a cause, a live probe cleans up its listeners, a
  measurement run checks its preconditions first: [probes.md](probes.md),
  read before the first probe.
- **Intermittent + user-reported = bake a persistent ring buffer into the
  build at FIRST report.** Instance tracers die on reload; the user should
  never hit a bug three times before anything records it.
- Log via `Zotero.debug("[Weavero] …")`; read with `zotero_read_logs`.
- Filter bugs: suspect GENERATION MISMATCH first (state from one apply read
  during another). Verify across TWO consecutive applies, never one. Measure
  through `rowProvider` (`iv.rowCount`/`getRow` bypass the filter patch).
  After any filter change, verify open-container hashes, not just row counts.

## Step 3: Locate the true cause

- Each candidate cause is one line, "X, because <evidence>", tested by ONE
  change; it reaches a commit message or report only once its test confirms
  it. After two failed fixes, stop fixing: back to Step 1/2 with a
  first-failure or boundary log. After a third, report the hypotheses tried
  and their evidence to the maintainer (or get a second opinion) before a
  fourth.
- "What removed it?" and "what should have put it back?" are different
  questions — when teardown looks clean, check the restore path.
- A signal that pattern-matches a known failure may have a different cause —
  check the evidence supports the specific action before acting on it. A
  handed-over mechanism is checked on the actual code path (the click's
  handlers, in order): a test fix held while its diagnosis did not
  (2026-12-09).
- A cause the code can show is read there before any probe run, on each
  Zotero major's branch of the mirror (`origin/10.0` and `main`): three
  greps settled one (2026-12-17).
- If it reproduces with Weavero disabled, it's upstream: add an entry to
  the upstream-bugs register with a "Retire when" line instead of patching
  what Weavero didn't cause (fix in Weavero only what Weavero caused). One
  pass proves it: remove Weavero from the profile and repeat the steps (a
  finding settled upstream that way, 2026-12-13; without Weavero the
  menubar shifts the layout 36 px).
- A geometry red, or a red that differs between machines: the checks in
  [probes.md](probes.md) (what sits above, the environment the code reads,
  the window's screen place).
- A red that needs an earlier spec: a leak (state or a hidden element left
  behind) is proven by the leaking spec then the victim, red on the old
  tree and green on the fixed one; the leaking spec's `after()` removes
  only what it made (2026-12-09/11). With no leak, look for a deferred
  upstream action the test does not wait for (a post-load focus on a
  timer; log focus moves with stacks, 2026-12-08).
- A "race" fix first proves the late event ever arrives: log the wait's
  outcome in the first trial run. A 20-s wait for the first filter apply saw
  none at all (2/2 Windows Z10): the marks were lazy runtime state, not a
  race (2026-12-12).
- A failure with an EMPTY message: suspect the assertion helper first
  (chai builds its message eagerly; inspecting a chrome window throws, so
  the assert threw while the code was right, 2026-12-11).
- A fix that clears the guard's check while the symptom stays: a second
  cause hid behind the first (2026-12-07). Look for a second cause before
  fixing the first: two stacked in one PDF bug (accents mapped to U+FFFD,
  every line-end hyphen dropped, 2026-12-11).
- A red from a spec written for this fix: read its assertion against the
  design before calling it a code bug -- the spec can be the wrong one (it
  expected a ranking the design applies to typed text only, 2026-12-12).

## Step 4: Fix minimally, comment the invariant

The comment states the constraint and the incident date, so the next reader
knows why the code refuses to be simplified.

A UI change (anything a user sees): INVOKE the `design` skill before the fix
and tick its checklist in the report.

A change that retires, re-scopes or moves a decision lists every path that
reaches it (grep every caller of the old path): a retired pref's observers
(a switch no longer read still reloaded every pane tree on each change,
2026-12-10); every refresh path of a predicate moved into Zotero's draw
pass (popup refresh, chips, Clear, header ticks -- a regroup of drawn rows
only hides them, the arrow keys still reach them, 2026-12-12). A guard the
fix relies on (a blur guard) is installed where the surface opens, not on
the one path that was tested (2026-12-12). A check that compares before
and after a delay first proves it still reads the same object: a closed
editor read as "all links gone" (2026-12-18).

## Step 5: Verify like it's release day

- INVOKE the /verify skill for the cycle (version bump, build, install,
  force-reload) — it owns the version rules; never bump from memory. A
  queued run and the tree it builds: the verify skill's "One machine, one
  queue". A script that reports a run reads that run's own log
  (2026-12-07). Before a fix goes to a build, run `npm run check:lint`
  too: the build's lint ratchet is not part of typecheck (2026-12-17).
- **Red first, on the code before the fix.** Never `git stash` for it: the
  stash list is shared by every worktree of the repo, and a pop applied
  another session's changes (2026-12-07); nor any git command chained after
  a test command (a stray `git switch --detach` ended a test chain,
  2026-12-11). Copy the file aside, put the base version in, keep it until
  the test runner EXITS (its retries rebuild from the tree), then restore
  and compare bytes (`cmp`). Or, beside the green run, run the red at a
  throwaway ref: a worktree at the base, the guard committed alone, or only
  the fix's modules reset to the base (2026-12-10/12; with no worktree:
  [guards.md](guards.md)). A red stops at the
  FIRST failing assertion: it must be the one the fix targets, not a
  fixture or setup line, and a spec with two guards needs one red ref each
  (2026-12-07/12/15). A red probe or a new guard goes in a spec that RUNS on
  the Zotero it targets: a title on `wvT.NATIVE_RETIRED`
  (`test/000-helpers.spec.js`) is marked pending on a Zotero with its own
  windows (11), so a probe there never ran and read green. Give the guard its
  own spec file, or check the list first (2026-12-13).
- Prove the fix against the ORIGINAL repro, plus the neighbouring cases the
  fix could plausibly break (e.g. same-state vs cross-state, both apply
  orders, with and without an active filter, a popup open on an object the
  fix swaps out, 2026-12-16). Test in the state where the gesture can
  happen at all: a popup-only path exists only with its feature's toggle
  OFF, and was tested with it ON (2026-12-17). A fix over real data
  (reference lists, links read from PDFs) is measured on a sample of real
  papers on BOTH Zotero majors, with a judge as strict as the reader's eye:
  a fix that cured the two reported cases left 53 of 101 links wrong on
  the other major (2026-12-11). Keep it only if no earlier sample gains a
  wrong answer; an adversarial review of the diff before the commit finds
  what the scores miss (2026-12-15). A focus or close fix is tested in the
  real press order: a real mousedown focuses an HTML button before its
  click, while a synthetic `click()` moves no focus and passes anyway --
  record the state at the mousedown and test both orders (2026-12-12). On
  Zotero 11 (no `sendMouseEvent`), send each scripted event to
  `elementFromPoint` at that moment and the click to the common ancestor of
  the down and up targets, as Gecko does (2026-12-17).
- Related reds the fix is said to clear: run each of those specs at the
  pre-fix commit too, alone -- full-suite reds can be order-dependent
  (2026-12-06). A change to init or wiring order also runs the
  source-contract specs (`init-phases`, `destroyed-instance-wiring`).
- A spec fixed after a red runs whole, and every assertion is read: a red
  first assertion hides the later ones (one stayed red unseen behind an
  await count, 2026-12-08).
- A fix to a test's timing is proven alone and inside its prefix, on every
  platform it targets, before a release tree (the branch skill's rule; two
  held a release, 2026-12-08).
- Popup code touched → run `test/popups.spec.js`. Suite-covered machinery
  touched → run the affected specs. Full `npm test` where the verify skill's
  "The merge tier, then one full run a day" calls for it, or on request.
- An agent that thinks a test is wrong stops and reports it; it never
  weakens or deletes a test to get green. An expectation that recorded the
  buggy output is updated, with the reason in the fix commit.
- After a hot reload, open reader tabs hold STALE DOM handlers — reopen the
  tab before judging reader-side behaviour, and say so in the report.

## Step 6: Lock it in (mandatory — a fix without this step is not done)

1. **Regression guard.** One of, in order of preference:
   - a spec in `test/` (temp-profile harness) that exercises the
     fixed behaviour (a parsing bug: a unit test on real stored text when
     it needs no Zotero, 2026-12-11),
   - a check in the matching live suite (`test/live/*.js`) when it needs the
     real Zotero,
   - an entry in the matching manual-protocol page (docs/gesture-testing,
     docs/real-input-testing, docs/restart-testing, …) when only human
     gestures can reproduce it.
   The guard must be one that WOULD have failed on the pre-fix code — not
   merely one that passes now. If genuinely no guard is possible, write the
   exemption down (in the fix commit and the report), never silently.
   Run a new guard before trusting it: one read as passing went red on its
   first run (2026-12-12). It tries every case from a fresh state, and also
   inside the window the code keeps after an action (the filter's 300-ms
   `_suppressTreeObserverUntil`): two first runs found a second cause and a
   bug in the fix that way (2026-12-18). A guard over many cases collects
   the wrong ones in one list and asserts it empty (`deepEqual(fails,
   [])`): the red log names each wrong row, and that red run can settle a
   guess of the investigation (2026-12-11). Guards for special cases (a
   rule set, X drawn over Y, a loop or hang, a side effect, input forms, a
   regex freeze, a one-platform fault, a render after a move, a wrap's
   teardown): [guards.md](guards.md).
   A guard that tolerates a state ("present or absent") is paired with a
   positive test that FORCES the path: a per-mark strip got one on review
   (2026-12-12).
2. **Route the lesson to its ONE home:** code convention → the matching
   `.claude/rules/` file; process mistake → the skill step that should have
   prevented it; hard behavioural constraint → the root AGENTS.md
   Hard invariants;
   upstream defect → the upstream-bugs register with a "Retire when"
   line; personal preference/state → agent memory. Prune anything the new
   text supersedes.
3. **The `fix:` commit names its guard** — "Guard: test/popups.spec.js" or
   "Guard: manual-only, docs/taskbar-overlay-testing.md" — so /release can
   audit coverage without archaeology. A spec guard also records its Step 5
   red: "Guard: test/x.spec.js, red on pre-fix, green after" -- written
   only once that spec ran green in Zotero: a scroll fix committed unrun
   moved the same 264 px as the old code. A red with the SAME number on
   the fixed tree means the fix never acted (2026-12-18).

## Step 7: Report

Cause first, in one sentence a teammate can repeat. Then the fix, the
verification evidence, the guard added in Step 6, and anything still only
testable by hand. Where a commit sits (before or after a merge) is read
from its parents (`git log --format='%h %p %s' -1`), never from a carried
summary (a wrong "before the merge" was reported on, 2026-12-08).

## Revisit when

- A fixed bug comes back while its guard still passes: Step 6's guard rule
  did not hold; tighten it here.
- The live bridge (its JS eval and log tools) is replaced, or Zotero gains a
  tracing or logging API an agent can read: Step 2's instrumentation follows.
- The agent can make trusted gestures itself: manual-only guards become live
  checks, and Step 1's "scripts can't reproduce gestures" weakens.
- Zotero rewrites the items tree's row model or merges search into the main
  pane (zotero/zotero#5658): Step 2's filter notes (generation mismatch,
  `rowProvider`) are re-checked.

Eval: [../../skill-evals/bugfix/](../../skill-evals/bugfix/) -- run it after editing this file.

---
name: release
description: Cut and publish a Weavero release. Use ONLY when the user explicitly approves a release ("start the release", "ok to release"). Runs the full gate battery, squashes the picked features on a release branch, tags, publishes, and hand-edits the notes.
---

# Release pipeline

**Precondition: the user has explicitly approved THIS release.** Suggesting a
release is fine; running this skill without their word is not.

> No `disable-model-invocation: true` here: in the VS Code extension it also
> hides `/release` from the palette. The gate is the precondition above plus
> the rule that releases and pushes need an explicit instruction in the
> user's current message.

## 1. Commit everything outstanding

`git status` in the repo root — land every WIP change as its own logical commit
first. A release must never bury uncommitted work (the 0.17.9-dev.78 build
vanished from history exactly this way). Anything not worth committing gets
reverted or explicitly reported, never left dangling.

## 2. Decide the version

Patch increment by default. Minor only if the user says it's substantive, or
it resets a feature flag / changes previous behaviour. Major is user-directed
only. The number may be higher than the dev line predicted — that's expected.

**Beta first, on the maintainer's word.** A version can go out as a beta
before the release: `X.Y.Z-beta.N` (N from 1), the same gates, published and
flipped as below; users who ticked Settings -> Weavero -> Updates -> "Get
beta versions" get it within the hour, everyone else stays on the release
(the maintainer, 2026-12-09). Ask which: beta or release. §5a says what
follows a beta.

To choose the content, show the user-facing changes of each candidate
against the latest release tag, and against the latest beta tag when one is
newer -- never a branch or commit inventory (the maintainer, 2026-12-11).

## 3. Gates (all must pass before touching versions)

- `npm test -- --exit-on-finish` → full suite green, no orphaned test Zotero,
  on both Zotero versions of the gate. When the maintainer's private
  conventions name a parallel Linux runner, this gate also runs there at once
  (verify skill §5, "A second runner"): its reds are fixed first, and the
  gate on the main test machine stays the last check.
- **A tested tree is reused, to get to a release faster.**
  When the candidate differs from the last tree whose FULL runs passed on both
  versions only by the version files (`git diff --stat <tested> <candidate>`
  lists nothing but `src/manifest.json`, `package.json`, `package-lock.json`),
  those runs satisfy the gate: name them (commit, log, pass count, per
  version) in the notes draft and the registers. Files no test reads
  (`.github/`, `ci/`) count like the version files when a grep of `test/` and
  `scripts/`, quoted in the draft, shows no reader (2026-12-07). Any other
  file, a test-only change included, means new full runs. So does a version
  that drops the tested tree's pre-release suffix while
  `src/modules/prefs-table.ts` has `devOnly` rows (without `betaOff`, for a
  beta): the version flips their defaults, so the gate runs on the bare
  version or the specs set the prefs they need (1.3.0, 2026-12-08). CI's
  test.yml on the pushed commit stays the final gate (§5).
- **Companions**: `npm run test:compat:check` first (all pins fresh: no bump,
  no `test(compat):` commit); else `npm run test:compat:bump`. Then
  `npm run test:compat`, so the run tests what users install. Check each
  moved XPI's add-on ID and version against its pin, read the run, commit the
  XPIs and PINS.json as `test(compat):`. A failure on a new version is a
  coexistence finding to diagnose, not a reason to hold the pin back quietly.
  Only `test/plugin-compat.spec.js` installs the companions: a targeted run
  "with companions" lists it FIRST in `WV_TEST_ENTRIES`, and its describes in
  the log are the proof (run.js's `pinned ok` lines check the disk only,
  2026-12-07).
- **Update path**: `npm run build`, then `npm run test:upgrade -- --zotero
  <Z11> --zotero <Z10>` in the background through the runner queue (about
  34 s per pair). From the latest release and the latest pre-release, each
  only when older than the candidate, named with explicit `--from` values
  (the default drops the beta when the release was published after it);
  updated in place, they keep the stores and prefs of the README inventory
  (test/upgrade/README.md, which also lists what it does not cover). On a
  Linux runner set `MOZ_HEADLESS=1` ("no DISPLAY" in 0 s otherwise). Read the
  check's `changed` list before calling it red: a pref Weavero rewrites on
  every update is a gap in the check, not a lost setting (1.3.2).
- `npm run check:atlas -- --xpi .scaffold/build/weavero.xpi` on the release XPI: grade A, no
  finding above low (scripts/check-atlas.mjs; AGENTS.md). A finding above low stops the release.
- prefs.html well-formedness (XUL-fragment wrap parse; see its rules file).
- **`npm run check:release`** on the bumped commit: CI's checks as CI runs them
  (a stale baseline fails there, not in `npm run build`), main's
  workflows, the version files, main and the tag on the remote (§5).
- **Ratchet drops are read**: `git diff <last tag>..<candidate> --
  scripts/any-baseline.json scripts/lint-baseline.json`. Each file whose count
  went DOWN shows, in the same range, the `any` (or the lint finding) its
  code lost; a drop with no such line is code that vanished, not a cleanup.
  The 1.3.5 candidate's full gate caught one: a teardown call joined onto
  the previous line's `//` comment, so `destroy()` never ran it, and the
  lowered `any` count hid the loss (2026-12-14).
- Live suites (`test/live/*.js`) if filter/search machinery changed since they
  last ran green — reset `search.quicksearch-mode` to the user's default
  (`fields`) before AND after; a polluted pref produces phantom failures.
- **Guard audit**: `npm run check:fixes -- <last-tag>..HEAD` — every `fix:`
  commit that changes code has a test in it, or names its guard or its written
  exemption (the /bugfix lock-it-in convention). A row its merge report already
  answers is cited with that answer; any other goes back through /bugfix Step 6
  before the release proceeds. For a candidate cut from the
  dev line, that range also lists the dev line's history from before the
  tag's squash: range from the dev line's merge of the tag instead
  (`git log --merges --grep "<last-tag>" devline`).
- **Diff review**: dump `git diff <last tag>..<candidate>` to a file and give
  it to one fresh read-only reviewer (Read/Grep/Glob only, with the
  maintainer's binding rules). Brief it with the release's feature plans; ask
  for Critical / Important / Minor findings with file:line and a
  "Declined to judge" list, and grade unspecified behaviour by its effect on
  a reasonable user. Start it as soon as the diff is complete, beside the
  full suite, not after it: a finding makes the full run stale (1.3.6,
  2026-12-16: it found a half fix a green full suite had missed). The main
  session checks every Critical and Important finding in the code (checked vs
  inferred). Fixes go through /bugfix; the rest go to the tracking registers.
- **Perf gate**: if the release ships perf-relevant changes (filter/search
  machinery, per-row or per-annotation rendering, reader load paths), run
  the matching Level-5 bench (`bench/bench-filter-search.js` for items-list
  filter and quick-search apply/clear; see bench/README.md for comparability rules) and
  compare against the reference results — regressions are measured, not
  felt.
- Remind the user of any manual protocols due (restart testing, popup
  contracts) — flagged, not silently skipped. The real-input pass
  ([docs/real-input-testing.md](../../../docs/real-input-testing.md)) is due at
  every release: at least its **Always** cases.

## 4. Squash and bump (the push-cadence convention)

Dev commits stay local, and the dev line (`devline`) is never pushed: the
maintainer picks what ships. First audit every origin/main commit not in the
dev line (`git log --oneline devline..origin/main`): PRESENT, PORTED or
DROPPED, each with its evidence (a tag never merged back lost a fix that
lived only in its squash, 2026-12-06). The same for a beta candidate: each
commit of the last published pre-release is in it, by ancestry, `git cherry`
or a dev-line twin carrying every part of it. Then build a release branch
that mirrors the released history shape:

```bash
git switch -c release-X.Y.Z origin/main
# merge each picked feature from its own branch (or cherry-pick it from devline);
# §3's gates run on THIS branch's tree
COMMIT_A=$(git commit-tree 'HEAD^{tree}' -p <origin/main tip> -m "feat(...): <release summary>")
git reset --soft $COMMIT_A
# set the clean version in the three files, npm run build (sanity), then:
git commit -am "release: bump to vX.Y.Z" && git tag vX.Y.Z
```

One squashed conventional `feat`/`fix` commit + a separate `release:` bump —
that's what renders in auto release notes. If origin/main moved (dependabot),
merge it in BEFORE squashing. Before a Dependabot PR is merged, list every
package its lockfile diff adds or changes, not only the one in its title
(knip 6.53.0 brought in a new package, globster; 2026-12-15). Merges in the
release branch collapse in the commit-tree squash (it takes the FINAL TREE),
but the guard audit ranges over the fix: commits they brought. After
publishing, merge the tag into `devline`, so the dev line carries the
release. `--force-with-lease` is allowed; plain `--force` and
`reset --hard` are not.

- A candidate that descends from `devline`, not main: first `git diff
  --diff-filter=D origin/main <candidate>` (a file main has and the
  candidate lacks is a loss to explain), then `git commit-tree
  <candidate>^{tree} -p origin/main` into a new worktree (2026-12-08).
- A patch off the last tag while `devline` holds the next minor:
  cherry-pick the fixes from `devline` (merging their feature branch drags
  pre-tag history into the guard audit), and rehearse the tag's merge back
  into `devline` in a throwaway worktree: the version files and the files
  the patch touched, resolved to the dev line's side (1.3.1, 2026-12-09).
- While a gate tests the release worktree, squash and bump with plumbing
  (`commit-tree`, a temporary `GIT_INDEX_FILE` for the version files): the
  tree under test never moves (1.3.1, 2026-12-10).

## 5. Publish

Before the push, the Zotero builds CI will download are the builds the gate
ran: test.yml's jobs take the LIVE release and beta channels (its "Resolve
the Zotero build" step; the beta rows only while the beta is newer than the
release) and Zotero 10 at its pinned `ZOTERO_10_VERSION` (since Zotero 11's
release, 2026-12-22), so a beta published after the gate meets the specs
first in CI (1.3.5, 2026-12-15: 11.0-beta.11 came out between the Linux gate
on beta.10 and the push; test.yml went red on the beta jobs). The
maintainer's private check compares them where present; otherwise read the
`dl?channel=` redirects by hand. A channel that moved, or an answer that
cannot be read: run the affected suite on the live build first and land any
spec adaptation as a `test:` commit BEFORE the push.

Nothing is pushed while `npm run check:release` exits 1. A red workflow on main
(one was, unread, 8 to 23 Dec) is repaired, or `--known` on the maintainer's word.
A `ci:` repair made on the dev line is offered for main at once: it needs no release.

```bash
# first: the live release + beta = the gate's builds, else stop
npm run check:release && git push origin main      # test.yml: Ubuntu, Windows, macOS x Zotero 11 (release), 10 (pinned), beta (when newer)
gh run watch <that test.yml run id> --exit-status    # in the BACKGROUND
npm run check:release && git push origin vX.Y.Z    # starts no workflow
gh workflow run release.yml -f tag=vX.Y.Z   # checks test.yml green on the tag's commit, builds, publishes -- manifests untouched
# install the PUBLISHED weavero.xpi (gh release download vX.Y.Z -p weavero.xpi)
# into the dev profile, force-reload, check version + a live feature, then:
gh workflow run flip.yml -f tag=vX.Y.Z      # switches update-beta.json (and update.json for a release) to that XPI
```

Stage, then flip (as Zotero's own flow "uploads ... but does not make the
build live"): release.yml publishes the
release with `WV_RELEASE_STAGE=1`, so the scaffold leaves the rolling
`release` tag's manifests alone and nobody is offered the version yet.
flip.yml writes the manifests for the XPI that is ON the release (its own
sha512; ci/flip-manifest.mjs). Every release and beta XPI carries
`update_url` = `update.json` (scaffold config, `scripts/update-url.mjs`):
Zotero's own updater follows the releases only, and Weavero itself reads
`update-beta.json` for the users who chose betas. `update-beta.json` holds
two entries, the newest beta while it is above the release, and the release:
- a beta flip writes `update-beta.json` only (the beta + the current
  release, read from the published file); `update.json` is untouched;
- a release flip writes `update.json`, and `update-beta.json` keeps the
  current beta only while its version is above the new release;
  `-f drop_beta=true` (release tags only) drops it at once.
A broken XPI never reaches auto-update. The flip is the outward step that
reaches users: it waits for the maintainer's word like the push.

Main goes up FIRST and the tag only once test.yml is green: test.yml is
the first CI run of every spec recorded or timed on the maintainer's
machine since the last push. A red test.yml is fixed by a `test:` commit
after the bump, the tag set on it -- never by a new version (the tag stays
local until test.yml is green), and `check:release` again before its push.
A job that failed before any test ran (a rate-limited download, "error code:
1015") is rerun alone: `gh run rerun <id> --failed`. So is, once, a spec that
passed on the same commit in an earlier run; a second red is a bug to
diagnose (1.2.6, 2026-12-06).
A red job whose rerun passes is named in the notes draft: both runs, and what
was read in its log (refs-card-buttons: 1.3.9, 1.3.11). release.yml
runs no suite: it refuses unless test.yml passed on that commit (any attempt).
Every wait on CI runs in the background, with a short status to the
maintainer at each step -- never chained foreground waits.

- **One test.yml run on main at a time**: its concurrency group is the
  branch, with `cancel-in-progress`, so re-running a job of an OLDER main
  run cancels the release commit's run (1.3.8, 2026-12-19). Before any `gh
  run rerun`, `gh run list --workflow test.yml --branch main` shows none in
  progress for another commit; an older run is re-run after the release run
  ends, or not at all.
- **Which reds decide**: read each red job's `experimental` flag from
  test.yml's matrix, never from memory: macOS on the RELEASE channel decides
  like Ubuntu and Windows (a macOS release red was filed as the experimental
  macOS beta, 2026-12-08). release.yml needs a green push run.
- **Triage before the run ends**: `gh api
  repos/<repo>/actions/jobs/<job id>/logs` gives a finished job's log while
  `gh run view --log-failed` still refuses. Compare the reds with the
  previous release's attempt 1 before `gh run rerun --failed`; a `test:`
  commit and a moved tag wait for the maintainer's word (2026-12-10).
- **A push whose output stops after its first line** is probably waiting on
  a permission prompt: check `git ls-remote` and the process list, and tell
  the maintainer at once (a tag push waited 25 min, 2026-12-10).

Monitor the run to conclusion (typecheck + the test.yml check + build +
publish). Then verify: release exists with `weavero.xpi` attached and the
manifests still on the previous version; after flip.yml, the rolling
`release` tag serves the new version -- `update.json` for a release; for a
beta, `update-beta.json` carries it above the release entry and `update.json`
still the last release. The XPI's own `update_url` ends in
`/release/update.json` for both (unzip -p weavero.xpi manifest.json); a
`update-dev.json` there means a test build was published by mistake.
The public manifest URL can serve the previous file after a green flip (a
CDN; about a minute on 1.3.5): `gh release view release --json assets` shows
the new one at once. Read the URL again before calling it different, and
report the flip live only when it matches (2026-12-10, 2026-12-16).

## 5a. After a beta

- **Say it to the testers**: the release notes' first line names it a beta
  and asks for reports through the "Beta report" issue form
  (`.github/ISSUE_TEMPLATE/beta.yml`, labels `bug` + `beta`; the
  maintainer, 2026-12-09: feedback goes to GitHub issues, "with a clear
  mention that they are using the beta", never to the Zotero forums; one
  `beta` label, no blocker label). Weavero's own "Report a Beta Problem" link
  opens that form with the versions filled in.
- **Promotion is the maintainer's call each time** (2026-12-09: no fixed
  soak, no blocker label). Before asking, read every open `beta` issue and
  put them in the question: the maintainer decides, issue by issue, whether
  one holds the promotion (then a fix as `-beta.N+1`, gates as usual,
  flipped). On the word, the release is the beta's tree with the clean
  version: §3's tested-tree rule reuses the beta's full runs when `git diff
  --stat <beta tag> <candidate>` lists only the version files. Then §4-§6 as
  for any release; the release flip leaves `update-beta.json` on the release
  alone (the beta is not above it).
- **Betas never block a hotfix**: a patch release for a stable regression
  goes out without a beta; a beta above it stays on `update-beta.json`.

## 6. Hand-edit the release notes

Auto-notes put chores under "### undefined" — always rewrite: user-facing
sections in plain language with the icon headers:
`### 🚀 New` / `### 🩹 Fixed` / `### ⚙️ Internal`. `gh release edit
vX.Y.Z --notes-file …`.

## 7. Aftermath

- Close/comment shipped issues only on the user's instruction.
- Local installs on `-dev.N` and branch builds are never replaced by
  themselves: their `update_url` is `update-dev.json`, never published, and
  Weavero shows "Release X is out" with an Install button (the maintainer,
  2026-12-09: a test build is "never replaced silently"). Install the
  release on the dev profiles by hand, or from that notice.
- Update the tracking registers whose entries just shipped.
- Interim tags swallow commits from the next release's notes — don't create
  tags between releases.

## 8. A bad release

Plugin updates only move forward: the add-on update checker Zotero takes
from Mozilla offers a version only when it is higher than the installed
one, so a release cannot be withdrawn from users who already have it. Recovery is a fast next version, as Zotero itself
does (10.0.3 eight days after 10.0.2 fixed what 10.0.2 broke; the
2026-11-03 study). In order:

1. **Stop the spread** (minutes): `gh workflow run flip.yml -f tag=<last
   good tag>` -- the manifests offer the previous version again, so no new
   install updates to the bad one. For a bad beta: flip the last good beta
   (`update-beta.json` only), or the release tag with `-f drop_beta=true`
   to leave beta users on the release; `update.json` is untouched by a beta.
   Users already on the bad version keep it until step 3 (a beta user gets
   the fix within the hour of its flip).
2. **Say so**: a pinned issue and, for a release, the release notes'
   first line ("Withdrawn: do not install; X.Y.Z+1 follows"). Mark the
   GitHub release a pre-release so README's "latest" link skips it
   (`gh release edit vX.Y.Z --prerelease`). Outward: on the maintainer's
   word.
3. **Fix forward**: the fix on `main` (or, if `main` has moved on with
   unreleased work, a `hotfix-X.Y.Z+1` branch from the bad tag carrying the
   fix alone), the next patch version through this skill, gates included,
   then flip.yml on it. Installed copies update to it.
   A patch on an OLDER line (`release-X.Y.x` from its last tag, while main
   carries a newer beta; 1.2.6, 2026-12-06):
   - its worktree runs its own `npm ci` (the dev line's node_modules differ);
     it runs the gates its own line has and names the missing ones (for
     test:upgrade: the dev line's `test/upgrade` copied in untracked, removed
     after);
   - GitHub reads the push trigger from the pushed commit's own test.yml:
     the line carries it in a `ci:` commit after the bump, the tag on that
     commit; release.yml and flip.yml run main's copy;
   - what its flip will write is read in `ci/flip-lib.mjs` first (rewritten
     after 1.2.6): a beta above it must stay in `update-beta.json`;
   - on a line for an older Zotero (1.3.x beside 1.4.0) its flip needs `-f
     newer_release=keep` (`remove` stops the newer release instead; without one
     it refuses), and release.yml leaves GitHub's "Latest" on the newer release
     (`ci/release-latest.mjs`);
   - a guard's Zotero version gate is per major (Zotero 10.0.10 shipped the
     Zotero 11 change it guarded);
   - the dev profile may carry a newer dev build (installing the patch there
     is a downgrade): the proof is then the published XPI's files identical
     to a local build of the tag, and `update.json`'s hash checked against it;
   - auto-notes range from the nearest ancestor tag: rewrite them (§6).
4. **Record it** in the mistakes ledger and the tracking registers: what
   broke, which gate should have caught it, the guard added.

## Revisit when

- Zotero's plugin repository opens to submissions, or Zotero hosts update
  manifests: §5's publish and flip steps gain or lose a channel.
- GitHub Actions or the scaffold change the release flow (`release.yml`,
  `flip.yml`, the staged release, the rolling `release` tag): §5.
- Zotero's update checker changes (a plugin version can be withdrawn or
  rolled back): §8's "updates only move forward".
- Claude Code can hide a skill from the model while keeping its slash
  command: the precondition note at the top (`disable-model-invocation`).
- The CI test matrix (test.yml: platforms x Zotero versions) changes: §3's
  gates and §5's "green on the tag's commit"; its concurrency group no longer
  puts every main run together: §5's "One test.yml run on main at a time".
- Zotero adds update channels for plugins, or sandboxed plugins (zotero#6080)
  lose the AddonManager: §2's beta, §5's two-entry `update-beta.json` and
  §5a move to what Zotero offers.

Eval: [../../skill-evals/release/](../../skill-evals/release/) -- run it after editing this file.

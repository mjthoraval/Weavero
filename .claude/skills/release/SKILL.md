---
name: release
description: Cut and publish a Weavero release. Use ONLY when the user explicitly approves a release ("start the release", "ok to release"). Runs the full gate battery, squashes the picked features on a release branch, tags, publishes, and hand-edits the notes.
---

# Release pipeline

**Precondition: the user has explicitly approved THIS release.** Suggesting a
release is fine; running this skill without their word is not.

> This skill carries no `disable-model-invocation: true`: in the VS Code
> extension that flag also hides `/release` from the command palette. The
> gate is the precondition above plus the standing rule that releases and
> pushes need an explicit instruction in the user's current message. Do not
> add the flag without checking that `/release` still autocompletes.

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
(the maintainer, 2026-12-09: "Integrate the beta channel into the workflow
for a release, to get earlier feedback on what is coming"). Ask which: beta
or release. §5a says what follows a beta.

## 3. Gates (all must pass before touching versions)

- `npm test -- --exit-on-finish` → full suite green, no orphaned test Zotero,
  on both Zotero versions of the gate.
- **A tested tree is reused, to get to a release faster.**
  When the candidate differs from the last tree whose FULL runs passed on both
  versions only by the version files -- `git diff --stat <tested> <candidate>`
  lists nothing but `src/manifest.json`, `package.json`, `package-lock.json`
  -- those runs satisfy the gate above: name them (commit, log, pass count,
  per version) in the release notes draft and the registers instead of
  running again. Any other file in that diff, a test-only change included,
  means new full runs. CI's test.yml on the pushed commit stays the final
  gate (§5); the companions gate below runs as before.
- **Companions**: `npm run test:compat:bump`, then `npm run test:compat`, so the
  run tests what users install. Check each moved XPI's add-on ID and version
  against its pin, read the run, then commit the XPIs and PINS.json as
  `test(compat):`. A failure on a new version is a coexistence finding to
  diagnose, not a reason to hold the pin back quietly.
- **Update path**: `npm run build`, then `npm run test:upgrade -- --zotero <Z11> --zotero <Z10>`, in the background through the runner queue (it launches its own Zotero instances, about 34 s per pair): the latest release and the latest pre-release, each only when older than the candidate (a hotfix skips the newer pre-release, a downgrade no user takes), updated in place to the candidate, keep the stores and prefs of the README inventory (test/upgrade/README.md, which also lists what it does not cover).
- prefs.html well-formedness (XUL-fragment wrap parse; see its rules file).
- `manifest.json` / `package.json` / `package-lock.json` parse + versions match.
- Live suites (`test/live/*.js`) if filter/search machinery changed since they
  last ran green — reset `search.quicksearch-mode` to the user's default
  (`fields`) before AND after; a polluted pref produces phantom failures.
- **Guard audit**: `git log <last-tag>..HEAD --oneline --grep "^fix"` — every
  `fix:` commit names its regression guard or its written exemption (the
  /bugfix lock-it-in convention). A fix with neither goes back through
  /bugfix Step 6 before the release proceeds.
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
maintainer picks what ships. Build a release branch, then mirror the released
history shape:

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
merge it in BEFORE squashing. Branch merges in the release branch are fine: the
commit-tree squash takes the FINAL TREE, so merge commits collapse with the
rest — but the guard audit must range over fix: commits that arrived via
merges too (`git log <last-tag>..HEAD` includes them). After publishing,
merge the tag into `devline`, so the dev line carries the release. `--force-with-lease`
is allowed; plain `--force` and `reset --hard` are not.

## 5. Publish

```bash
git push origin main      # test.yml: Ubuntu, Windows, macOS x Zotero stable, beta
gh run watch <that test.yml run id> --exit-status    # in the BACKGROUND
git push origin vX.Y.Z    # starts no workflow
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
local until test.yml is green). A job that
failed before any test ran (a rate-limited download, "error code: 1015")
is rerun alone: `gh run rerun <id> --failed`. release.yml runs no suite:
it refuses unless test.yml passed on that commit (any
attempt). Every wait on CI runs in the background, with a short status to
the maintainer at each step -- never chained 10-minute foreground waits.

Monitor the run to conclusion (typecheck + the test.yml check + build +
publish). Then verify: release exists with `weavero.xpi` attached and the
manifests still on the previous version; after flip.yml, the rolling
`release` tag serves the new version -- `update.json` for a release; for a
beta, `update-beta.json` carries it above the release entry and `update.json`
still the last release. The XPI's own `update_url` ends in
`/release/update.json` for both (unzip -p weavero.xpi manifest.json); a
`update-dev.json` there means a test build was published by mistake.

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
  gates and §5's "green on the tag's commit".
- Zotero adds update channels for plugins, or sandboxed plugins (zotero#6080)
  lose the AddonManager: §2's beta, §5's two-entry `update-beta.json` and
  §5a move to what Zotero offers.

Eval: [../../skill-evals/release/](../../skill-evals/release/) -- run it after editing this file.

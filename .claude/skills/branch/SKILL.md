---
name: branch
description: Run a parallel/branch development effort and merge it back. Use when work must not touch the shared clone's dev line (devline) - a second agent session, a risky feature, or an isolated test build - and when merging such a branch back.
---

# Branch development lifecycle

Ambient rules in AGENTS.md cover *detecting* a shared clone and the version
suffixes. This skill is the procedure.

## 1. Start

- **Separate clone**, a directory named `weavero-<name>` (short,
  feature-evocative: `defatt`, `annsrc`); branch `<name>` off the current
  `devline` tip (the dev line; `main` carries releases only). Set `git config user.name/email` locally in the clone.
  The name must be new (`git rev-parse --verify <name>` fails) and the
  checkout's `git log -1` that base: a helper reused an old folder silently (2026-12-08).
  Record that base commit in the branch's brief: §3's review diffs from it.
- **Place it OUTSIDE the folder the agent session opened.** Claude Code
  registers the skills of every checkout below the opened folder as scoped
  variants (`weavero-x:feature`, `GitHub:feature`...), one set per
  worktree. The maintainer's notes name the place.
- **Versions**: `-<name>.N` of the next version, NEVER the dev line's `-dev.N`
  (verify skill owns the rule). First build = `<next>-<name>.1`.
- **Instance allocation**: say which Zotero instance the branch session
  tests in (dev profile 6100 / source build 6101). If it shares an
  instance with another session, every install states which version
  replaced which.

## 1b. Issue branches and test builds

For a fix that a reporter must try before it ships, and for several
issues in flight at once:

- Branch `issue-<N>` off the **last release tag** (not devline), so the
  reporter tests the fix alone, not the dev line's unrelated work in progress.
  Branch off devline only when the fix needs something unreleased.
- Versions `<next>-issue<N>.dev.M` (e.g. `0.21.2-issue48.dev.1`), one M
  per code state, never the dev line's `-dev.N`. Zotero orders these above the
  last release and below the next one, so the reporter's install updates
  itself when that release ships (checked with Services.vc.compare).
- A lighter alternative to a separate clone for this: a git worktree,
  `git worktree add <the place §1 names>/weavero-issue<N> issue-<N>`, outside
  the opened folder as §1 says -- each branch keeps its own checkout and
  build directory; the registers still live in the shared clone.
- Hand the build over with `gh workflow run test-build.yml -f issue=<N>
  --ref issue-<N> [-f note="..."]` once the branch is pushed. GitHub runs
  the workflow file AS IT EXISTS ON THAT REF, so the branch must carry
  `.github/workflows/test-build.yml`; a branch cut from a release older
  than the workflow (before v0.21.2) gets it copied from main in its own
  `ci:` commit first (without it the run fails with "Workflow does not
  have 'workflow_dispatch' trigger"). The XPI
  lands on the `test-builds` pre-release (anchored on the first commit,
  so it sits at the bottom of the Releases page) and the workflow
  comments on the issue with the link, commit and branch.
- Merge back as in §3; the suffixed versions are discarded, the branch
  deleted. Old XPIs stay on the release (old issue links keep working; cap
  1,000 assets per release).

## 2. During

- No commits to the shared clone's `devline` (or `main`) — all work in the branch clone.
- Registers (`work/`) live in the SHARED clone; append entries there rather
  than forking them.
- Before any commit: `git diff` for hunks that aren't yours (another
  session may share even the branch clone). To commit only some hunks with no
  terminal, build the patch for `git apply --cached` in BYTES mode (text mode
  broke the patches of CRLF files: "patch does not apply", and a fix was
  committed without its hunks, 2026-12-13); read `git show --stat` of each commit before
  the next.
- Track the dev line: rebase or merge `devline` into the branch at natural checkpoints
  so the final merge is small. In such a catch-up, set the version files back
  to `-<name>.N` (git merges them silently); a ratchet red (`check:any`,
  `check:ignored`, `check:lint`) may be the branch's own code under a lowered baseline: check
  the branch tip first. After it, `test:pick --base devline` gives the
  branch's own picks, `--base <the tip before it>` only the dev line's
  incoming ones (2026-12-11, 12).
- A `node_modules` that is a link to another checkout's: never `npm ci` or
  `npm install` through it, it empties the shared target (2026-12-11); remove
  the link first. A tool "not found" mid-run there: look for an install in the
  target before reading the red.
- Probes (instrumentation, screenshots) go on a throwaway branch off yours,
  never merged (2026-12-08, 11). Each throwaway branch or ref (a probe, a
  `<name>-base` for reruns on the base) is listed in the hand-off for
  cleanup (2026-12-11).
- Commit at each green check: a restart then loses minutes, not a commit
  (two restarts in one night, 2026-12-12).
- Tests on the branch: the specs `npm run test:pick -- --base devline --list`
  picks (its default base is `main`: on a branch off devline it picked 202
  specs, 2026-12-11), on
  Zotero 11 and Zotero 10 -- NOT the full suite: §3 runs the merge tier on
  the merged tree, and the daily full run covers it (verify skill §5, "The
  merge tier, then one full run a day").
  A branch that changes init or wiring order also runs the specs that
  assert on the source itself (grep `test/` for the init's await or
  `gone()` counts: `init-phases`, `destroyed-instance-wiring`), picked or
  not: one asserting exactly 3 awaits was found only by a full gate
  (2026-12-08).
  A fix to a timing wait is proven alone AND in its prefix, on each OS it
  targets: one proven only inside full-gate prefixes timed out alone and held
  a release (2026-12-08).
- An agent that thinks a test is wrong stops and reports it; it never
  weakens or deletes a test to get green.

## 3. Merge back (runs in the SHARED clone)

1. The maintainer's explicit word for THIS merge into `devline`, in the
   current conversation, given with the gate evidence; a plan that "merges
   forward into devline" is a devline merge and is asked as its own question;
   a relayed word is checked at its source (2026-12-09, twice). Both trees
   clean; `git merge-tree --write-tree --name-only devline <name>` lists the
   conflicts; announce the merge to any other live session BEFORE starting
   (they must not commit mid-merge).
2. **Gates on the branch's diff, before merging.** `<base>`
   is the branch's merge target, the branch it forked from and merges
   into (the maintainer's notes name it):
   - `/code-review medium`, or the reviewer agent
     ([../../agents/reviewer.md](../../agents/reviewer.md)), on `<base>...<name>`
     (other agents: an equivalent correctness review of that diff), correctness only,
     against the branch's plan and its decisions, once the branch is
     feature-complete, beside its test run (it found two faults a
     commit-by-commit reading missed, 2026-12-16). Blockers are fixed on the branch first;
     the review's verdict goes in the merge report, with the
     result of each spec it expected to fail, run before the merge (a red one is
     a finding). A split verdict: only the proven part merges. A branch an agent
     wrote: the reviewer (read-only, a fresh one) also gets the brief and
     the agent's report, treats the report as unverified claims, and
     returns what is missing, extra or misunderstood against the brief,
     with Critical / Important / Minor and file:line. Fix rounds go back
     to the same agent; after three, the maintainer decides.
   - `npm run test:diff -- <base>...<name>` (removed or weakened tests:
     deleted `it`/`describe`, removed assertions, added `.skip`/`.only`
     or an early `return;`, raised or switched-off timeouts, removed test
     files). Paste its output into the merge report and account for
     each row: moved, intended, or restored. A release tag merged back
     into `devline` too: git brought a deleted assertion with no conflict
     (2026-12-18).
   - `npm run check:fixes -- <base>..<name>`: a `fix:` commit that changes
     code has a test in it, or a `Guard:` line (an exemption gives its
     reason). A row is answered in the merge report or by a commit that adds
     the guard, never by rewriting history others already have. A test: commit
     it lists as close by is opened: does it guard this fix? Older rows do not
     block.
   - `npm run build` on the branch tip: its prebuild runs typecheck,
     `check:features`, `check:any`, `check:ignored`, `check:lint`, which targeted runs and
     unit tests skip (new `any` got through twice, 2026-12-07 and 11). A
     failed build leaves the previous XPI in the build folder: never hand
     it over under the new commit's name. A rehearsal runs the same checks
     on the merged tree before any spec.
   - What the merge brings comes from git, not from a brief: `git
     merge-base` and `git log <base>..<name>` (a branch said to bring in
     another one already held it, 2026-12-07).
   - A docs-only branch (nothing under `src/`, `test/`, `scripts/`, the
     build config): no merge tier and no bump in steps 4-5; the review and
     test:diff still run (merges ac219c33 and 40c3b182, the merge tier
     waived by the maintainer, 2026-12-06 and 07). A change to `.claude/`
     hooks or settings is NOT docs-only: it keeps the merge tier and the
     bump (the maintainer, 2026-12-08).
3. Merge the branch into `devline`. Resolve with the branch's `-<name>.N`
   versions DISCARDED: the merged line takes the next `-dev.N` (never
   reuse a number another session announced): a conflict in the three
   version files keeps the target's, and step 5 bumps; so does a conflict
   in the `any` baseline, its lowering in its own `build:` commit after the
   merge. A branch whose head is its own version bump is merged at the
   commit before that bump (2026-12-08). Git may merge the version files
   with no conflict: `git merge --no-commit`, then `git checkout devline --
   <version files>`. Read every conflict hunk (a few can still need a
   product decision: stop and ask), and list the files both sides changed
   since the merge base: a fix both carried (a hand port) merged with no
   conflict into a duplicate declaration (2026-12-11).
4. On the merged tree: `npm run typecheck` + the MERGE TIER on Zotero 11,
   every merge: `npm run test:fast -- --base <the dev line's commit before
   this merge> --head HEAD --list` prints its `WV_TEST_ENTRIES` (every spec of
   at most 30 s plus the specs the merge's diff picks, however long; about
   25 min). The base: note `git rev-parse devline` before merging, or, right
   after `git merge` and before any other commit, `ORIG_HEAD`; an empty diff
   (a base that is already the merged tree) makes test:fast refuse. The merge
   is not done until the tier is green. When test:fast says "run the full
   suite" (pick-specs' reasons, verify skill §5 "Which specs"), or exits
   non-zero, run the full suite then. Its reds are compared with the base's
   latest full run (red titles, a set difference sorted with `LC_ALL=C`);
   each red not in the base runs alone, three times, on both commits before
   it is called the merge's or flaky (2026-12-07).
   The FULL suite, on every Zotero version of the gate, runs ONCE A DAY on
   the day's dev-line tree, on an idle machine (verify skill §5), however
   many merges landed; where the maintainer's private conventions name a
   parallel Linux runner, it runs there too, at once (verify skill §5, "A
   second runner"). A red there names its spec: run that spec alone on
   the day's merge commits (`git log --first-parent devline`) to find the
   merge that broke it, and fix it before the next merge. No green daily run
   for a day that had merges: the next merge waits for one.
   A `check:any` (or `check:ignored`) red on the merged tree from the other side's `any`: raise
   the baseline as `.claude/rules/src-ts-core.md` says (`--allow-raise`,
   its own `build:` commit after the merge commit); an `any` written while
   resolving is new code: type it.
   A gate already run on the same tree stands in for the tier: a
   fast-forward, or a merged tree that differs from the tested branch tip
   only by the version files (`git diff --stat <tip> HEAD`); cite that run
   (verify skill §5's reuse rule; 2026-12-09, 2026-12-11), after reading
   its log's pass/fail lines: a reported green is not a run.
5. Single `chore:` bump to the next `-dev.N`.
6. **Install + self-test immediately** (standing rule): build, install
   into the running instance stating which version replaced which,
   force-reload, live-test BOTH sides' features on the merged build.
7. Update registers whose entries the branch resolves or adds.
8. Send the handoff (below) to other live sessions. Pushes stay HELD
   until the user's explicit word.

Several merges in a row: one table from the first merge on (merge, bump,
tier run, verdict), carried by each handoff. One bump after the last merge
and one full gate on the final tree (base: `devline` before the first
merge) may stand for a tier and a bump each; every merge stays its own
first-parent commit, so a red can be bisected (four merges, 2026-12-14).
Plan the test lanes for the
merges whose test:fast asks the full suite (five merges in one night, three
of them full-suite, 2026-12-11): any batch with a change to `src/index.ts`
wiring does, so a "one merge tier" plan becomes a full run (2026-12-12).
Before the first merge, dry-run each pair of branches (`git merge-tree
--write-tree --name-only <a> <b>`): two branches that built the same feature
show as content conflicts. Then abort and let the branch's owner merge
`devline` into it (2026-12-12); never rewrite one branch's spec while
merging for the other.

## 4. Handoff message template

> The `<name>` branch has been merged into devline in this shared clone.
> - New commits on top of `<their-last-sha>`: `<sha> <subject>` ...
> - Dev line is now at `<version>`; your next bump is `<version+1>`.
>   Do not re-use `<version>`.
> - Your working tree already contains the merged code; any build now
>   includes: `<feature list>`.
> - Merged specs: `<spec files/blocks>`. Merge tier: `<result>`; daily full
>   run: `<pending (when) / result>`.
> - Review (`/code-review medium` or the equivalent): `<verdict, blockers fixed>`.
>   test:diff: `<its output, each row accounted for>`.
> - Installs into shared instances: state which version replaced which.
> - Register changes: `<work/ entries>`.
> - Pushes held until `<condition>`.

Fill in every line of that template; omit none.

## Revisit when

- Claude Code stops registering the skills of nested checkouts, or its own
  worktree isolation covers the case: §1's "outside the opened folder" rule.
- Branch suites run in CI on every push: §3's merge tier and daily full run
  can reuse them, and §2's picked-specs rule follows.
- The daily full run keeps finding what a merge tier passed (a slow spec
  broken by a merge): lower test:fast's `--max`, or have pick-specs pick
  that spec for the files it covers.
- Agent sessions can message each other or share a task list natively: §4's
  handoff template becomes that message.
- Zotero's version comparison or update-manifest rules change: §1b's
  `-issue<N>.dev.M` ordering (above the last release, below the next).
- GitHub Actions or the scaffold change how test builds are published: §1b's
  `test-build.yml` hand-over.

Eval: [../../skill-evals/branch/](../../skill-evals/branch/) -- run it after editing this file.

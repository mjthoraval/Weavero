---
name: branch
description: Run a parallel/branch development effort and merge it back. Use when work must not touch the shared clone's dev line (devline) - a second agent session, a risky feature, or an isolated test build - and when merging such a branch back.
---

# Branch development lifecycle

Ambient rules in AGENTS.md cover *detecting* a shared clone and the version
suffixes. This skill is the procedure. (Worked examples: `weavero-defatt`,
`weavero-annsource`, `weavero-fx153`.)

## 1. Start

- **Separate clone**, a directory named `weavero-<name>` (short,
  feature-evocative: `defatt`, `annsrc`); branch `<name>` off the current
  `devline` tip (the dev line; `main` carries releases only). Set `git config user.name/email` locally in the clone.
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
- Merge back as in §3; the branch's suffixed versions are discarded and
  the branch deleted. Old XPIs stay on the release on purpose: the links
  in old issues keep working, an old build installed later updates itself,
  and the cap is 1,000 assets per release (no total-size limit).

## 2. During

- No commits to the shared clone's `devline` (or `main`) — all work in the branch clone.
- Registers (`work/`) live in the SHARED clone; append entries there rather
  than forking them.
- Before any commit: `git diff` for hunks that aren't yours (another
  session may share even the branch clone).
- Track the dev line: rebase or merge `devline` into the branch at natural checkpoints
  so the final merge is small.
- Tests on the branch: the specs `npm run test:pick -- --list` picks, on
  Zotero 11 beta and Zotero 10 -- NOT the full suite: §3 runs the merge tier on
  the merged tree, and the daily full run covers it (verify skill §5, "The
  merge tier, then one full run a day").
- An agent that thinks a test is wrong stops and reports it; it never
  weakens or deletes a test to get green.

## 3. Merge back (runs in the SHARED clone)

1. Both trees clean; announce the merge to any other live session BEFORE
   starting (they must not commit mid-merge).
2. **Gates on the branch's diff, before merging.** `<base>`
   is the branch's merge target, the branch it forked from and merges
   into (the maintainer's notes name it):
   - `/code-review medium`, or the reviewer agent
     ([../../agents/reviewer.md](../../agents/reviewer.md)), on `<base>...<name>`
     (other agents: an equivalent correctness review of that diff), correctness only,
     against the branch's plan. Blockers are fixed on the branch first;
     the review's verdict goes in the merge report.
   - `npm run test:diff -- <base>...<name>` (removed or weakened tests:
     deleted `it`/`describe`, removed assertions, added `.skip`/`.only`
     or an early `return;`, raised or switched-off timeouts, removed test
     files). Paste its output into the merge report and account for
     each row: moved, intended, or restored.
3. Merge the branch into `devline`. Resolve with the branch's `-<name>.N`
   versions DISCARDED: the merged line takes the next `-dev.N` (never
   reuse a number another session announced).
4. On the merged tree: `npm run typecheck` + the MERGE TIER on Zotero 11,
   every merge: `npm run test:fast -- --base <the dev line's commit before
   this merge> --head HEAD --list` prints its `WV_TEST_ENTRIES` (every spec of
   at most 30 s plus the specs the merge's diff picks, however long; about
   25 min). The base: note `git rev-parse devline` before merging, or, right
   after `git merge` and before any other commit, `ORIG_HEAD`; an empty diff
   (a base that is already the merged tree) makes test:fast refuse. The merge
   is not done until the tier is green. When test:fast says "run the full
   suite" (pick-specs' reasons, verify skill §5 "Which specs"), or exits
   non-zero, run the full suite then.
   The FULL suite, on every Zotero version of the gate, runs ONCE A DAY on
   the day's dev-line tree, on an idle machine (verify skill §5), however
   many merges landed. A red there names its spec: run that spec alone on
   the day's merge commits (`git log --first-parent devline`) to find the
   merge that broke it, and fix it before the next merge. No green daily run
   for a day that had merges: the next merge waits for one.
   If `npm run check:any` (prebuild) fails on the merged tree because the
   other side's explicit `any` now add up past the baseline, the merge
   brought them in: raise it with `node scripts/check-any.mjs --update
   --allow-raise "merge of <branch>: <file> +N"` in its own `build:` commit
   after the merge commit, never by editing the JSON. An `any` written
   while resolving the merge is new code: type it instead.
5. Single `chore:` bump to the next `-dev.N`.
6. **Install + self-test immediately** (standing rule): build, install
   into the running instance stating which version replaced which,
   force-reload, live-test BOTH sides' features on the merged build.
7. Update registers whose entries the branch resolves or adds.
8. Send the handoff (below) to other live sessions. Pushes stay HELD
   until the user's explicit word.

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

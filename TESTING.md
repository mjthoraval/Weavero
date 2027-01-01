# How Weavero is tested

Each layer below says what it is, the command, how long it takes and what it
**cannot** show. They go from the cheapest to the most expensive. A change runs
every layer that covers it, cheapest first.

The step-by-step workflows are in [.claude/skills/](.claude/skills/): `verify`
(which tests for which change), `branch` (merging), `release` (the gates).

The times are orders of magnitude. The suite grows every week, so this page
gives no count of tests. To count for yourself:

```bash
ls test/*.spec.js | wc -l          # spec files that run inside Zotero
ls test/unit/*.unit.ts | wc -l     # unit test files
npm run test:unit                  # ends with the number of unit tests
npm run check:ci-time              # the predicted time of each CI job
```

## Which layer for which change

| Change | Run |
|---|---|
| Any edit in `src/` | Level 0; `npm run build` runs it all |
| Pure logic in `src/lib/` | a unit test first (Level 1), then the picked specs |
| Anything a user sees or that touches Zotero's data | the picked specs (Level 2) on Zotero 11 and Zotero 10, then a look at the change in a running Zotero (Level 4) |
| A merge into the development line | the merge tier (Level 2) and `npm run test:diff` |
| Filter, search or reader filter | also the live suites (Level 4) |
| Something other plugins also touch | also the companions test (Level 3) |
| Saved data, or what happens at an update or a quit | also the upgrade test or the quit test (Level 3) |
| Drags, focus, start, disable, sessions | also the matching manual protocol (Level 4) |
| Code that runs per row, per annotation, or when a reader opens | also a benchmark (Level 5) |
| Once a day on the development line | the full suite (Level 2), on Zotero 11 and Zotero 10 |
| A release | the full suite on both, Level 3, the manual protocols that are due, then CI (Level 6) |

## Level 0: static checks

`npm run build` runs these before it builds, and stops at the first that fails.
Each takes seconds.

| Command | What it refuses |
|---|---|
| `npm run typecheck` | any TypeScript error, in `src/` and in most of `test/`; then (`check:nulls`) a value of `src/` used though it may be null or undefined, but for the files listed in `scripts/nulls-todo.json` |
| `npm run check:features` | a setting that belongs to no feature or to two; a feature that names a page, spec or file that does not exist |
| `npm run check:any` | a new `any` type (ratchet) |
| `npm run check:sync-io` | a new file read that blocks Zotero's main thread (ratchet) |
| `npm run check:ignored` | a new error swallowed without a stated reason (ratchet) |
| `npm run check:circles` | a new import that closes or joins a circle of files (ratchet) |
| `npm run check:size` | a file of `src/` that passes 1,000 lines, or a bigger one that grows, by more than 40 lines (ratchet) |
| `npm run check:lint` | a new lint finding in `src/`, or a new fixed wait in `test/` (ratchet) |
| `npm run check:waits` | a text given where a wait expects a time |
| `npm run check:prefs-html` | a Settings page that is not well formed |

A **ratchet** compares a count per file with a baseline kept in
`scripts/*-baseline.json`: the count may go down, never up. When it goes down,
lower the baseline with the script's `--update` and commit it. In CI,
`check:lint`, `check:ignored` and `check:circles` also fail on a baseline that was not lowered.

After the build, `npm run check:atlas` reads the built add-on and applies the
code checks of the [Zotero Plugins Atlas](https://zoteroplugins.org/p/weavero):
nothing above "low", grade A.

`npm run check:dead` reports unused code. It is a report, not a gate.

**Cannot show:** that anything works. These checks read the code, they never
run it in Zotero.

## Level 1: unit tests

`npm run test:unit` runs `test/unit/*.unit.ts` in plain Node with Mocha, without
Zotero, in about a minute or less. They cover pure logic: the parsers, matchers and sorts of
`src/lib/`, and the scripts of `scripts/`. A fix to pure logic starts here, with
a case that fails on the old code.

**Cannot show:** anything that needs Zotero, a window or a database.

**Do these tests notice a broken rule?** A green run does not say so: a test can
run a line and check nothing about it.
`npm run test:mutation -- --files src/lib/<file>.ts` puts small faults in a copy
of the code, one at a time, and lists those that no unit test noticed (this is
called mutation testing). Each line of the list is perhaps a missing test, and
someone has to judge it. It is a help for writing tests, not a gate and not a
grade. It is installed apart, and its [README](tools/mutation/README.md) says how
to read a result.

## Level 2: specs inside Zotero

`npm test` builds Weavero, starts a real Zotero with a throwaway profile,
installs the build and runs `test/*.spec.js` in it with Mocha and Chai. Your own
library is never opened. The runner is
[zotero-plugin-scaffold](https://github.com/zotero-plugin-dev/zotero-plugin-scaffold).

- **Which Zotero:** set `ZOTERO_PLUGIN_ZOTERO_BIN_PATH`, in the environment or in
  `.env`.
- **Which specs:** `WV_TEST_ENTRIES=test/popups.spec.js npm test` runs only the
  files named, separated by commas.
- **On Linux** a local run shows no window; `WV_TEST_HEADED=1` shows it.
- **A good run** ends with `Test run completed - <N> passed`. Without that line,
  the run did not finish, whatever its exit code.

There are three sizes of run:

| Run | Command | Time | When |
|---|---|---|---|
| Picked specs | `npm run test:pick -- --list` | minutes | day to day |
| Merge tier | `npm run test:fast -- --base <the line before the merge> --head HEAD` | about half of the full suite | every merge, on Zotero 11 |
| Full suite | `npm test` | about an hour and a half on one machine (December 2026) | once a day on the development line, and at a release, on Zotero 11 and 10 |

`test:pick` and `test:fast` start no Zotero. They print a list of files, to pass
on as `WV_TEST_ENTRIES`.

- **`test:pick`** compares your branch with `main` (`--base <ref>` for another
  base). It picks the specs that name what you changed, follows imports to find
  what a change reaches, and adds a small set that always runs. With `--list`,
  it gives the reason for each. When it cannot follow a change, or picks more
  than half of the suite, it says "run the full suite".
- **`test:fast`** takes every spec file that runs in 30 seconds or less, by the
  times in `test/spec-times.json`, plus what `test:pick` picks.

**`npm run test:diff`** runs nothing either. It lists the tests that a branch
removed or weakened: deleted tests and assertions, added skips, early returns,
longer timeouts. Each line is to be explained before a merge. It reads the lines
of the diff, not the meaning of the code, so it can miss a weakened test.

**Cannot show:**

- what a real mouse or keyboard does. The specs mostly send synthetic events,
  and Zotero and the system treat some of those differently;
- window focus, when the run has no visible window;
- a large, old library: each run starts from an empty one;
- other plugins, a real update, a real quit (Level 3).

A picked run or a merge tier can miss a break in a spec it left out. The daily
full run is there to catch it.

## Level 3: other plugins, updates, quitting

These run on the developer's machine. CI does not run them.

**Companions: `npm run test:compat`.** Runs the suite with four other plugins
installed: Default Attachment, Zotero Reading List, Annotation Markdown and
Better Notes. Their versions are pinned, with a checksum, in
[test/compat-plugins/PINS.json](test/compat-plugins/PINS.json).
`npm run test:compat:check` checks the files and says which pins are behind the
latest release, without starting Zotero. `npm run test:compat:bump` moves them
to the latest releases. It takes as long as a full suite; with
`WV_TEST_ENTRIES`, put `test/plugin-compat.spec.js` first.
*Cannot show:* any other plugin or version; a companion that does not yet
declare support for the Zotero under test, which is skipped; or the companions'
effect on the spec files that run before `plugin-compat.spec.js`, which installs
them.

**Upgrade: `npm run test:upgrade -- --zotero <path to Zotero>`**, after a build.
Installs an earlier version (by default the latest release and the latest beta,
each in turn) in a throwaway profile, fills it with data,
updates it to the new build, restarts Zotero, and checks that no data and no
setting was lost. It takes about half a minute for each pair of previous version
and Zotero version.
*Cannot show:* Zotero finding and downloading the update by itself, or an update
with several windows open. The full list is in
[test/upgrade/README.md](test/upgrade/README.md).

**Quit: `npm run test:quit -- --zotero <path to Zotero>`**, after a build. Quits
a real Zotero while Weavero is still saving, starts it again, and checks that
nothing was lost.
*Cannot show:* a power cut or a failing disk.

## Level 4: a running Zotero, and hands

**A look at the change.** Every development build is installed in a running
Zotero with a test profile, and the change is tried there. An agent can do part
of it through the
[MCP bridge](https://github.com/introfini/mcp-server-zotero-dev).

**Live suites** ([test/live/](test/live/README.md)). `run-all.js` checks the
filter, the search modes, the reader filter and several windows on a library
with real volume. The `core` profile takes 5 to 10 minutes, `full` 10 to 20.
*Cannot show:* a stable result while the library changes. Run it again if a sync
or an edit happened meanwhile.

**Manual protocols**, for what no script can do:

- [Real-input pass](docs/real-input-testing.md): real clicks and keys, 15 to 20
  minutes, before every release
- [Gestures and focus](docs/gesture-testing.md): drags, windows, focus
- [Restart](docs/restart-testing.md) and [resilience](docs/resilience-testing.md):
  windows, tabs and sessions come back
- [Disable, re-enable, reinstall](docs/disable-testing.md): nothing left behind,
  nothing doubled
- [Windows taskbar badges](docs/taskbar-overlay-testing.md)
- [Better Notes](docs/bn-compat-testing.md): what the companions test leaves out

*Cannot show:* anything beyond the machine and the day they were run.

## Level 5: benchmarks

[bench/](bench/README.md) holds scripts that time the filter, the search, the
opening of a reader, scrolling and the window machinery in a running Zotero, a
few minutes each. Compare the result with an earlier one from the same machine;
one more than 1.5 times slower is looked into.

**Cannot show:** a speed that holds on another computer or another library.

## Level 6: CI

[test.yml](.github/workflows/test.yml) runs the full suite on every pull request
to `main`, every push to `main`, every Monday, and by hand. A change to
documentation alone starts no run.

| | Zotero 11 (the current release) | Zotero 10 (a pinned version) |
|---|---|---|
| Ubuntu | 4 parts | 4 parts |
| Windows | 4 parts | 4 parts |
| macOS | 5 parts, reported but not decisive | 5 parts |

Zotero's beta is added, in the same parts, whenever it is newer than the release;
on macOS it does not decide either. Each part is one job, balanced by the times
in `test/spec-times.json` and predicted at 40 to 60 minutes. The Ubuntu jobs on
the current release also run the type check, the ratchets for lint, blocking
reads and ignored errors, the waits check, the Atlas check and the unit tests.

On CI only, a failed test is tried up to twice more, with a limit per run. Every
retry is written in the job's summary: it is a flaky test to repair, not a pass
to forget.

**Releases.** [release.yml](.github/workflows/release.yml) is started by hand on
a tag. It does not run the suite again: it requires a green `test.yml` run of a
push to `main` for that commit, or for the beta it promotes when only the
version changed. Then it checks the types, builds and publishes. Before the
push, `npm run check:release` runs the same checks as CI, except the suite.

**Cannot show:** Level 3, Level 4 and Level 5, which CI does not run.

## When a new Zotero comes out

The `upstream-check` skill compares Zotero's changes with the places where
Weavero hooks into it. To tell a Zotero bug from a Weavero bug, repeat the steps
without Weavero, or run Zotero's own test suite on a Zotero built from source.

Before any Zotero is started, compare the files of the two builds, in some ten seconds:

```
npm run check:zotero -- --zotero <new Zotero> --against <old Zotero>
```

Each is a Zotero folder (`C:/Program Files/Zotero`) or its `app/omni.ja`; without `--against`, the
installed Zotero is the old one. It finds in `src/` the names of Zotero that Weavero relies on, and lists:

- **GONE**: a method, a member, a key given to a call, a text id, an icon, a CSS variable or a class that
  the new Zotero no longer has; a method that now throws, takes fewer arguments, or moved away from where
  Weavero replaces it. Exit code 1. A name Weavero tests before it uses it is listed apart.
- **CHANGED**: a method Weavero wraps whose text differs, the place shown (`--all`: both texts in full).
- how many names are as before.

Each line is a place to read, not a proven break: the name may serve an older Zotero only.
**Cannot show:** a name that is still there and behaves otherwise, a change of Firefox's own behaviour,
what a page looks like, speed. "Nothing obvious has gone" does not mean that Weavero works: the specs say that.

It is most useful from one beta to the next, where it prints a few lines or none. From one major version
to the next it is a long reading list, and says so first. It is not part of the build, CI or a release.

The features and the Zotero versions they were checked on are in
[docs/compatibility.md](docs/compatibility.md).

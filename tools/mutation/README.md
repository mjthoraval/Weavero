# Mutation testing

A tool for developers of Weavero. It answers one question: **would the unit
tests notice if a rule of the code disappeared?**

It makes a copy of the code, puts one small fault in it, runs the unit tests,
and starts again with the next fault. When a test fails, the fault was noticed.
When every test stays green, a rule of the code is not tested: that is what the
report lists. The faults are made by [Stryker](https://stryker-mutator.io/).

It is not part of the plugin, of `npm ci`, of the build or of CI. It never opens
Zotero, and it changes no source file.

## Install it, once

```bash
npm ci                                            # Weavero's own packages
npm ci --ignore-scripts --prefix tools/mutation   # this tool
```

The versions are exact, and `package-lock.json` pins everything they bring.

## Run it

```bash
npm run test:mutation -- --files src/lib/links.ts   # one file, or several separated by commas
npm run test:mutation -- --since main               # the files of src/lib changed since a commit or a branch
npm run test:mutation -- --all                      # everything: hours
```

A file needs a unit test that imports it (`test/unit/*.unit.ts`); the others are
named and left out. One file takes from seconds to many minutes, depending on its
size and on how many tests reach it.

The reports go to `tools/mutation/out/`: `SUMMARY.md`, then one file per module.
A second run with the same code and the same tests uses the first one's result,
so a long run that was stopped goes on where it was. The other options (`--out`,
`--workers`, `--minutes`...) are at the top of [run.mjs](run.mjs).

## What it changes

Only two kinds of fault, because they are the ones that remove a rule:

- **a condition is fixed** to always true or always false: the rule
  "if the year does not fit, refuse" is gone;
- **a block is emptied**: the function, or the branch, does nothing.

`--all-faults` adds the other kinds (another text, another number, `<` for
`<=`...). Those lists are long, and most of their lines teach nothing.

## Reading a result

One place looks like this (an invented example):

```
- **src/lib/links.ts:120** in sameYear `` if (a.year !== b.year) return false; ``
  a.year !== b.year can always be false. Unit specs that ran it: links.
```

Read it so: *"the refusal of another year can be deleted, and `links.unit.ts`
stays green although it runs that line."* Then decide which one it is:

1. **A missing test.** Think of an input where the rule matters: two papers that
   differ by the year only. Write that test, and check it: it must fail when you
   delete the rule by hand, and pass when you put it back.
2. **Tested elsewhere.** The tool runs the unit tests only. "In Zotero, perhaps"
   names the specs that may cover the line inside a real Zotero. It goes by names,
   it proves nothing: open the spec.
3. **A fault that changes nothing.** The condition only saves time, or a later
   line refuses the same inputs. Leave it.
4. **Code that nobody needs.** If no input makes the rule matter, the rule itself
   may go.

"Never run" means that no unit test reaches the line at all.

For 3 and 4, let the tool remember your answer, so that nobody reads the place again:

```bash
npm run test:mutation -- --judge src/lib/links.ts:120 --verdict "no difference" --why "line 124 refuses the same input"
```

It goes to [judged.json](judged.json), which is part of the repository: commit it.
The other verdict is `"dead code"`. The place is known by its function and the
text of its line, not by its number, and it comes back when that text changes.

Sometimes the missing test, once written, fails on the real code. Then you have
found a bug.

**The figure is not a grade.** The report says how many faults were tried and
noticed, to show that the run worked. Do not aim at a percentage and do not
compare files with it: faults that change nothing count against a file, and a
test written only to raise the figure is a test nobody needs.

## Tests that refuse slow code, tests it leaves out

Stryker's copy of the code is slower than the code. A test that also refuses
slow code would fail there, so it runs with a clock that hardly moves: its time
limit always holds, and everything else it checks is checked.

A test that fails on the copy before any fault is in it is left out, for instance
one that reads a source file and counts what is in it. Its name is printed at the
end of the run and stands in `SUMMARY.md` and in the report of each file that its
spec reaches. A place in such a report may be one that the test checks.

## The open port

While it works, Stryker listens on a random network port, **for the whole local
network and not only for your computer** (in the version pinned here). Its
processes use it to send log messages to each other.

- **Linux with [bubblewrap](https://github.com/containers/bubblewrap)** (`bwrap`):
  nothing to do. The run happens in a closed box without network, where only this
  checkout and the output folder can be written.
- **Windows, macOS, or Linux without it**: the run is a normal one, and says so.
  If your system asks whether to let Node accept connections, answer no: the tool
  only needs its own computer. On a network you do not trust, wait for a better one.

## Changing the tool

- [run.mjs](run.mjs): the command, the box, the runs, the summary.
- [mutation-lib.mjs](mutation-lib.mjs): the decisions (which tests, what is worth
  reading, how faults are grouped). Its tests: `test/unit/mutation-lib.unit.ts`.
- [stryker.config.mjs](stryker.config.mjs), [mocha-hooks.mjs](mocha-hooks.mjs):
  what Stryker and Mocha are told.

With `--new-only`, the summary lists only the places that the previous result of
the same file did not have, and counts the others. It is meant for a run that is
repeated, for instance every week.

After a change of the grouping, `--reread` writes the reports again from the kept
results, without running anything.

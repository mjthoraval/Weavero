// The size limit on src/: a file stays under 1,000 lines; one already over it may shrink, not grow (MJT, 2026-12-26).
//
//   npm run check:size                                              (node scripts/check-size.mjs; prebuild and CI run it)
//   node scripts/check-size.mjs --update                            (lower the baseline after a file shrank)
//   node scripts/check-size.mjs --update --allow-move               (code moved between files)
//   node scripts/check-size.mjs --update --allow-raise "<reason>"   (a file must grow by more than the margin)
//   node scripts/check-size.mjs --update --cut "<version>"          (the merge script only, at each cut)
//
// Why 1,000: on 2026-12-26, 60 of the 368 files were over it and held 74 % of the lines, and of the 59 files
// added in the 60 cuts before that day only 2 began over it: it holds the big ones, and new code already fits.
//
// Counted: the lines of each .ts, .js and .mjs file under src/, comments and blank lines included.
// Compared with scripts/size-baseline.json (the files over the limit, with their lines):
//   - a growth of 40 lines or fewer (MARGIN) past the baseline, or past 1,000 for a file that was under it,
//     passes with a note: a bug fix is never held. In those 60 cuts, 218 of the 291 times a branch grew a big
//     file it was by 40 lines or fewer;
//   - more than that FAILS (exit 1). Put the new code in a file of its own (src/lib for pure logic), or say why
//     it belongs there: --update --allow-raise "<reason>", kept in the baseline's `raises`. It may go in the
//     commit of the code itself;
//   - a file that shrank: a note, also in CI. The next cut lowers its baseline.
// --allow-move: refused when the files that grew gained more than the others lost (one margin apart).
//
// Merging. Two branches that each add 30 lines to one file are each within the margin, and 60 together. So the
// merge script writes the baseline anew BEFORE it builds the merged tree, with --cut: it takes every size as it
// is and never refuses. Each branch was held when it was built; the cut is not a second gate. The baseline has no
// total, so branches meet in it only where both raised; then take either side and run --cut
// (`git checkout --ours scripts/size-baseline.json`): it is computed from the tree, not merged. Every run says how
// far the big files are from where they began (`start`), since growths within the margin do add up over the cuts.
// Never edit the JSON by hand.

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { LIMIT, MARGIN, countLines, bigFiles, judge, updated } from "./check-size-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts", "size-baseline.json");
const EXT = /\.(ts|js|mjs)$/;

/** The lines of every source file under `dir`, by repo-relative posix path. */
function sizesOf(dir = "src", out = {}) {
    for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
        const p = dir + "/" + e.name;
        if (e.isDirectory()) sizesOf(p, out);
        else if (EXT.test(e.name)) out[p] = countLines(readFileSync(join(ROOT, p), "utf8"));
    }
    return out;
}

function fail(...lines) {
    for (const l of lines) console.error(l);
    process.exit(1);
}

const line = ({ file, from, to }) => `  ${file}: ${from} -> ${to} (${to > from ? "+" : ""}${to - from})`;
const signed = (n) => (n > 0 ? "+" : "") + n;
const sum = (files) => Object.values(files).reduce((a, b) => a + b, 0);

function main() {
    const argv = process.argv.slice(2);
    const has = (f) => argv.includes(f), text = (f) => { const v = (argv[argv.indexOf(f) + 1] || "").trim(); return v.startsWith("--") ? "" : v; };
    const update = has("--update"), move = has("--allow-move"), raise = has("--allow-raise"), cut = has("--cut");
    if ((move || raise || cut) && !update) fail("check:size: --allow-move, --allow-raise and --cut go with --update.");
    if (raise && !text("--allow-raise")) fail('check:size: --allow-raise needs a reason: --update --allow-raise "<why the file must grow>"');
    if (cut && !text("--cut")) fail('check:size: --cut needs the version: --update --cut "<version>"');

    const doc = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : null;
    if (!doc && !update) fail("check:size: no baseline (scripts/size-baseline.json). Write it with: node scripts/check-size.mjs --update");
    const sizes = sizesOf(), big = bigFiles(sizes), base = doc ? doc.files : null;
    const { over, near, down } = judge(base || big, sizes);
    const start = doc ? doc.start : { date: new Date().toISOString().slice(0, 10), files: Object.keys(big).length, lines: sum(big) };
    const state = `${Object.keys(big).length} files over ${LIMIT} lines, ${sum(big)} lines in them` +
        ` (since ${start.date}: ${signed(Object.keys(big).length - start.files)} files, ${signed(sum(big) - start.lines)} lines)`;

    if (update) {
        const files = updated(base, sizes, { cut, raise, move });
        if (!files) fail(`check:size: --update refuses a growth of more than ${MARGIN} lines:`, ...over.map(line),
            move ? "Not a move: the other files lost fewer lines than these gained." : "Code moved between files: --update --allow-move.",
            'The file must grow: --update --allow-raise "<reason>".');
        const raises = doc && doc.raises ? doc.raises.slice() : [];
        if (raise && over.length) raises.push({ date: new Date().toISOString().slice(0, 10), reason: text("--allow-raise"), files: over.map((x) => line(x).trim()) });
        writeFileSync(BASELINE, JSON.stringify({
            _about: "The files under src/ over the size limit, with their lines, held by scripts/check-size.mjs (prebuild, CI). Written by its --update, never by hand; after a merge conflict take either side and run `node scripts/check-size.mjs --update --cut \"<version>\"`.",
            start,
            files,
            ...(raises.length ? { raises } : {}),
        }, null, 2) + "\n");
        for (const x of cut ? [...over, ...near, ...down] : raise || move ? [...over, ...down] : down) console.log(line(x));
        console.log(`check:size: baseline written${cut ? " for " + text("--cut") : ""}: ${state}.`);
        return;
    }

    if (over.length) fail(`check:size: grown by more than ${MARGIN} lines past the baseline (or past ${LIMIT} lines):`, ...over.map(line),
        "Put the new code in a file of its own (pure logic: src/lib/). Code moved between files: node scripts/check-size.mjs --update --allow-move.",
        'It belongs there: node scripts/check-size.mjs --update --allow-raise "<reason>", committed with the code.');
    if (near.length) console.log([`check:size: note, big files that grew (up to ${MARGIN} lines pass):`, ...near.map(line)].join("\n"));
    if (down.length) console.log(["check:size: shrank (node scripts/check-size.mjs --update keeps it):", ...down.map(line)].join("\n"));
    console.log(`check:size: ok, ${state}.`);
}

main();

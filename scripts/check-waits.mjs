// No text where a wait takes a time, in test/ (test/live and test/upgrade included).
//
//   npm run check:waits        (node scripts/check-waits.mjs; prebuild runs it)
//
// wvT.waitFor(cb, timeout, interval) returns null when the time is over: it does not throw and takes no message.
// `wvT.waitFor(cb, 3000, "the popup")` looks as if it did; the text became the interval, so the wait polled without
// a pause and a failed one said nothing (found in 29 places, then 19 more, 2026-12-23). The helper refuses it when
// the spec runs; this check refuses it before. The message goes to the assertion:
//
//   assert.isOk(await wvT.waitFor(cb, 3000), "the popup");
//
// The rule, and what it sees of a file's own wrappers: check-waits-lib.mjs. No baseline: none is allowed.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { textTimes } from "./check-waits-lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
// Not test/unit: no Zotero there, and its cases spell the mistake out.
const files = readdirSync(join(ROOT, "test"), { recursive: true }).map((f) => "test/" + String(f).replace(/\\/g, "/"))
    .filter((f) => /\.(?:js|mjs)$/.test(f) && !/^test\/unit\/|\/node_modules\//.test(f)).sort();
const found = [];
for (const f of files) {
    try {
        for (const x of textTimes(readFileSync(join(ROOT, f), "utf8"))) found.push(`  ${f}:${x.line}  ${x.call.slice(0, 160)}`);
    } catch (e) {
        found.push(`  ${f}  ${e.message}`);
    }
}
if (found.length) {
    console.error(`check:waits: ${found.length} place(s) in test/ to repair:\n${found.join("\n")}\n` +
        "A text given as a time: wvT.waitFor(cb, timeout, interval) takes numbers of milliseconds. " +
        'Give the message to the assertion: assert.isOk(await wvT.waitFor(cb, 3000), "what").');
    process.exit(1);
}
console.log(`check:waits: no text given as a time (${files.length} files).`);

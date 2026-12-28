// Loaded by Mocha inside Stryker, whose copy of the code is slower (it counts what runs). Two kinds of test need help there:
//  - a test that also refuses slow code (isTimed, mutation-lib.mjs) runs with a clock that hardly moves: its time limit always
//    holds, and all the rest it asks is asked. Code that no longer ends is still caught, by Stryker's own time limit;
//  - a test that run.mjs saw failing on the copy before any fault was put in (WV_MUT_SKIP, a JSON list of titles) is left out,
//    and written to WV_MUT_SKIPLOG.
import fs from "node:fs";
import { isTimed, timedHelpers } from "./mutation-lib.mjs";

const skip = new Set(process.env.WV_MUT_SKIP && fs.existsSync(process.env.WV_MUT_SKIP) ? JSON.parse(fs.readFileSync(process.env.WV_MUT_SKIP, "utf8")) : []);
/** @type {Map<string, string[]>} */
const helpers = new Map();
/** @type {Set<string>} */
const said = new Set();
const real = { date: Date.now, perf: performance.now };

export const mochaHooks = {
    /** @this {any} */
    beforeEach() {
        const t = this.currentTest, title = t.fullTitle();
        if (skip.has(title)) {
            if (process.env.WV_MUT_SKIPLOG && !said.has(title)) {
                said.add(title);
                fs.appendFileSync(process.env.WV_MUT_SKIPLOG, JSON.stringify({ title, file: String(t.file || "").replace(/\\/g, "/").replace(/^.*(?=test\/unit\/)/, "") }) + "\n");
            }
            this.skip();
        }
        if (t.file && !helpers.has(t.file)) helpers.set(t.file, timedHelpers(fs.readFileSync(t.file, "utf8")));
        if (!isTimed(String(t.fn), helpers.get(t.file) || [])) return;
        // A thousandth of a millisecond a look: a loop that waits for the clock still ends.
        const d0 = real.date.call(Date), p0 = real.perf.call(performance);
        let n = 0;
        Date.now = () => Math.floor(d0 + (n += 0.001));
        performance.now = () => p0 + (n += 0.001);
    },
    afterEach() {
        Date.now = real.date;
        performance.now = real.perf;
    },
};

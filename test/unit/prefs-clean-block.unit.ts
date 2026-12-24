// Settings -> Remove Built Data is never greyed by the feature switches (code review
// 2026-12-02, upgrade-4; MJT 2026-12-03): with References or Relations off the built
// data stays on disk, and an uninstall removes nothing (bootstrap.js), so this block is
// the one way to clean it up. It keeps its data-gated-by (it folds and is searched with
// its section) and carries data-wv-no-grey, which the grey-out (prefs/index.ts
// bindMasterDisable) skips. The live check, the block in the real Settings with
// References off: test/sdt-clean.spec.js.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as features.unit.ts).
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));

describe("prefs.html -- Remove Built Data is not greyed by the switches (upgrade-4)", () => {
    it("the block keeps its section's gates for the fold and opts out of the grey-out", () => {
        const html = readFileSync(join(root, "src", "prefs.html"), "utf8");
        const tag = /<vbox\b[^>]*\bid="wv-sdt-clean-block"[^>]*>/.exec(html);
        expect(tag, "the block").to.not.equal(null);
        expect(tag![0]).to.match(/\bdata-wv-no-grey="true"/);
        // Since the G5 Settings the old section switches are no longer read: only the feature's own.
        expect(tag![0]).to.match(/\bdata-gated-by="enableReferences"/);
    });

    // The reference card's five ticks are the other marked block: no switch turns them off, as
    // the Feeds card uses them with Relations off (review of card138, F1, 2026-12-17).
    it("the grey-out skips a block marked data-wv-no-grey; no other block is marked than Remove Built Data and the card's ticks", () => {
        const src = readFileSync(join(root, "src", "prefs", "index.ts"), "utf8");
        const body = /function bindMasterDisable\(doc\) \{[\s\S]*?\n {4}\}\n/.exec(src);
        expect(body, "bindMasterDisable").to.not.equal(null);
        expect(body![0]).to.match(/hasAttribute\("data-wv-no-grey"\)\) continue;/);
        const html = readFileSync(join(root, "src", "prefs.html"), "utf8");
        const marked = html.match(/<[a-z:]+\b[^>]*\bdata-wv-no-grey="true"[^>]*>/g) || [];
        expect(marked.map((t) => (/\bid="([^"]+)"/.exec(t) || [])[1])).to.deep.equal(["wv-refs-card-buttons-block", "wv-sdt-clean-block"]);
    });
});

// Code review 2026-12-02, upgrade-8: the pane measured all the built data (a stat per
// attachment) as soon as Settings opened, the block folded or far below. The measure
// now waits for the block to come into view (an IntersectionObserver on it); the
// button measures by itself (_wvSbCleanAsk). The live check: test/sdt-clean.spec.js
// "Settings: the built data is measured only once its block is in view".
describe("prefs/index.ts -- Remove Built Data measures only once its block is in view (upgrade-8)", () => {
    it("bindSdtClean's one measure call sits in `measure`, run by the block's IntersectionObserver (or where there is none)", () => {
        const src = readFileSync(join(root, "src", "prefs", "index.ts"), "utf8");
        const body = /function bindSdtClean\(doc\) \{[\s\S]*?\n {4}\}\n/.exec(src);
        expect(body, "bindSdtClean").to.not.equal(null);
        const b = body![0];
        expect(b.match(/_wvSbCleanMeasure\(/g) || [], "one measure call").to.have.length(1);
        const fn = /const measure = \(\) => \{[\s\S]*?\n {8}\};/.exec(b);
        expect(fn, "the measure helper").to.not.equal(null);
        expect(fn![0]).to.include("_wvSbCleanMeasure(");
        expect(b).to.match(/new win\.IntersectionObserver\(\(entries\) => \{\s*for \(const e of entries\) if \(e\.isIntersecting\) \{ measure\(\); break; \}/);
        expect(b).to.include("io.observe(block)");
        // measure() run nowhere else than in the observer and the no-observer fallback.
        expect((b.match(/\bmeasure\(\);/g) || []).length, "two calls: the observer's and the fallback's").to.equal(2);
        expect(b).to.include("if (!io) measure();");
    });
});

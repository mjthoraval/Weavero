// No `visibility: visible` in Weavero's styles (leftbtn141; MJT 2026-12-23, "One leftover icon"). Zotero's item pane, the
// reader's side pane and the tabs are XUL decks: a panel not chosen is hidden by an INHERITED `visibility: hidden` alone
// (toolkit xul.css), so an element said `visible` in it shows through the panel on top. `inherit` shows it with its pane.
// Live: test/hover-buttons-hidden-pane.spec.js.
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node (as features.unit.ts).
// @ts-ignore
import { readdirSync, readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const SRC = join(fileURLToPath(new URL("../..", import.meta.url)), "src");

/** Where it is right, and how many times. */
const RIGHT: Record<string, number> = {
    "modules/tab-split.ts": 1,   // the deck's own panels: the two sides of a split
    "modules/reader.ts": 2,      // in the reader's page, a document of its own
    "modules/pane.ts": 1,        // the column picker's check, in a popup
};

const files = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, "/")).filter((f) => /\.(ts|js|css|x?html)$/.test(f));

describe("styles: nothing is said `visibility: visible` inside a pane that can be hidden", () => {
    it("in every file of src", () => {
        const found: Record<string, number> = {};
        for (const f of files) {
            const s = readFileSync(join(SRC, f), "utf8") as string;
            // A declaration (its `;` or `}`), not the words of a comment; or set by a script.
            const n = (s.match(/(?<![\w-])visibility\s*:\s*visible\s*(!important\s*)?[;}]|\.visibility\s*=\s*["']visible|["']visibility["']\s*,\s*["']visible/g) || []).length;
            if (n) found[f] = n;
        }
        expect(files.length).to.be.greaterThan(100);
        expect(found).to.deep.equal(RIGHT);
    });
});

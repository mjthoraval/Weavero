// "Your Libraries" spacing rules in prefs.html (code review of trial1202,
// 2026-12-04): the heading's rule must out-rank ".wv-block h3" (same 0,1,1 and
// later in the sheet, so it won), and the gap under the block must not hang on a
// :last-child line that is hidden whenever the build is on (src-ts-ui.md "CSS
// overrides must out-rank what they override").
import { expect } from "chai";
// Node's own modules: tsconfig types the Zotero runner's world, without @types/node
// (as features.unit.ts).
// @ts-ignore
import { readFileSync } from "node:fs";
// @ts-ignore
import { join } from "node:path";
// @ts-ignore
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** (b, c) of a simple selector: classes / attributes / pseudo-classes, then tags. */
const spec = (sel: string): [number, number] => {
    const b = (sel.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length;
    const c = sel.replace(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g, " ").split(/[\s>+~]+/).filter(Boolean).length;
    return [b, c];
};
/** Strictly more specific: the rule it must beat comes later in the sheet. */
const gt = (a: [number, number], o: [number, number]) => a[0] > o[0] || (a[0] === o[0] && a[1] > o[1]);

describe("prefs.html -- Your Libraries spacing rules apply (review 2026-12-04)", () => {
    const html = readFileSync(join(ROOT, "src", "prefs.html"), "utf8");
    const rules: { sels: string[]; body: string; at: number }[] = [];
    const re = /([^{}<>]+)\{([^{}]*)\}/g;
    for (let m = re.exec(html); m; m = re.exec(html)) {
        rules.push({ sels: m[1].split(",").map((s) => s.replace(/\/\*[\s\S]*?\*\//g, "").trim()), body: m[2], at: m.index });
    }

    it("the heading's margin rule out-ranks every .wv-block h3 rule after it", () => {
        const mine = rules.find((r) => r.sels.some((s) => /wv-sdt-stats h3$/.test(s)) && /margin/.test(r.body));
        expect(mine, "a heading rule").to.not.equal(undefined);
        const sel = (mine as { sels: string[] }).sels.find((s) => /wv-sdt-stats h3$/.test(s)) as string;
        for (const r of rules) {
            if (r.at <= (mine as { at: number }).at || !/margin/.test(r.body)) continue;
            for (const s of r.sels) if (/(^|\s)\.wv-block h3$/.test(s)) expect(gt(spec(sel), spec(s)), sel + " against " + s).to.equal(true);
        }
    });

    it("no :last-child gap rule on the counts' lines", () => {
        expect(html).to.not.match(/\.wv-sdt-stats > \.wv-desc:last-child/);
    });
});

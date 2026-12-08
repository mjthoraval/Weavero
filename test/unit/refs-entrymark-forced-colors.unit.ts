// The entry mark's sheet (refs.ts ENTRYHL_CSS): under forced colors (Windows High
// Contrast) the outline must win over the dark page's look. src-ts-ui.md "CSS
// overrides must out-rank what they override": the dark rules (0,3,0) beat the
// forced-colors ones (0,2,0), and the Highlight outline was drawn at 30 %
// through plus-lighter on a dark page (code review of trial1202, 2026-12-04).
// For each property a rule outside the @media block sets, the block's rule for it
// must have a selector at least as specific as every outside selector setting it.
import { expect } from "chai";

/* eslint-disable @typescript-eslint/no-explicit-any */
const G: any = globalThis;
const saved: Record<string, any> = {};
const STUBS = ["PathUtils", "IOUtils", "Zotero", "Components", "Services"];
let css = "";

/** Class, attribute and pseudo-class count (b of a,b,c); the sheet has no ids. */
const spec = (sel: string) => (sel.match(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g) || []).length;
interface Rule { sels: string[]; props: string[] }
function rules(text: string): Rule[] {
    const out: Rule[] = [];
    for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        out.push({
            sels: m[1].split(",").map((s) => s.trim()).filter(Boolean),
            props: m[2].split(";").map((d) => d.split(":")[0].trim()).filter(Boolean),
        });
    }
    return out;
}

describe("modules/refs -- the entry mark under forced colors out-ranks the dark look (review 2026-12-04)", function () {
    before(async () => {
        for (const k of STUBS) saved[k] = G[k];
        G.PathUtils = { join: (...a: string[]) => a.join("/") };
        G.IOUtils = {}; G.Zotero = { debug: () => {}, Prefs: { get: () => undefined } };
        G.Components = {}; G.Services = {};
        const m: any = await import("../../src/modules/refs");
        css = m.wvRefsEntryMarkCss();
    });

    after(() => {
        for (const k of STUBS) { if (saved[k] === undefined) delete G[k]; else G[k] = saved[k]; }
    });

    it("every property of the forced-colors block wins over the rules before it", () => {
        const at = css.indexOf("@media (forced-colors)");
        expect(at, "a forced-colors block").to.be.above(0);
        const outside = rules(css.slice(0, at));
        const inside = rules(css.slice(css.indexOf("{", at) + 1));
        expect(inside.length).to.be.above(0);
        for (const r of inside) {
            for (const prop of r.props) {
                // The outside rules that set this property on the same element kind.
                for (const o of outside) {
                    if (!o.props.includes(prop)) continue;
                    const sameTarget = (s: string) => s.replace(/\[data-wv-dark\]/g, "");
                    for (const os of o.sels) {
                        if (!r.sels.some((is) => sameTarget(is) === sameTarget(os))) continue;
                        const best = Math.max(...r.sels.filter((is) => sameTarget(is) === sameTarget(os)).map(spec));
                        expect(best, prop + ": forced-colors " + r.sels.join(", ") + " against " + os).to.be.at.least(spec(os));
                    }
                }
            }
        }
    });
});
